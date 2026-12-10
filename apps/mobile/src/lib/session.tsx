import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { API_URL } from '@/lib/config';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import { resetEmailState } from './emailstate';
import { api, ApiError, ApiUser, LoginResponse, normalizeBaseUrl, RegisterInput, ShopInput, Subscription } from './api';
import { countByStatus, kvGet, kvSet, retryRejected, wipeAll } from './db';
import { describeSyncError, syncNow } from './sync';

const SESSION_KEY = 'session.v1';
const DEVICE_KEY = 'device.id.v1';
const URL_KEY = 'api.url.v1';
const SYNC_EVERY_MS = 60_000;

export interface Session {
  apiUrl: string;
  token: string;
  user: ApiUser;
  businessName: string;
  deviceId: string;
  deviceCode: string;
}

interface SyncState {
  /** null = not tried yet, true/false = whether the last attempt reached the server */
  reachable: boolean | null;
  syncing: boolean;
  pending: number;
  rejected: number;
  lastSyncAt: string | null;
  error: string | null;
}

interface Ctx {
  ready: boolean;
  session: Session | null;
  savedApiUrl: string;
  sync: SyncState;
  /** bumps whenever local data changed, so screens know to reload */
  dataVersion: number;
  /** the shop's trial / subscription, as of the last time the phone reached the server */
  subscription: Subscription | null;
  /** identifier = email (owners) or phone number (cashiers) */
  login: (apiUrl: string, identifier: string, password: string) => Promise<void>;
  /** sign up, step 1 */
  signup: (input: { ownerName: string; email: string; password: string; acceptTerms: boolean }) => Promise<void>;
  /** sign up, step 2 done: the code was accepted */
  markEmailVerified: () => Promise<void>;
  /** sign up, step 3: create the shop */
  createShop: (input: ShopInput) => Promise<void>;
  register: (apiUrl: string, input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  syncNow: () => Promise<void>;
  retryRejected: () => Promise<void>;
  refreshCounts: () => Promise<void>;
  bumpData: () => void;
  /** owners with more than one branch: every active branch, the one chosen (null = all branches), and the branch this phone sells for */
  branches: { id: string; name: string }[];
  branchSel: string | null;
  sellBranch: { id: string; name: string } | null;
  chooseBranch: (id: string | null) => Promise<string | null>;
}

const SessionContext = createContext<Ctx | null>(null);

export function useSession(): Ctx {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [savedApiUrl, setSavedApiUrl] = useState<string>(process.env.EXPO_PUBLIC_API_URL ?? '');
  const [dataVersion, setDataVersion] = useState(0);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [branchSel, setBranchSelState] = useState<string | null>(null);
  const [sellBranch, setSellBranch] = useState<{ id: string; name: string } | null>(null);
  const [sync, setSync] = useState<SyncState>({
    reachable: null,
    syncing: false,
    pending: 0,
    rejected: 0,
    lastSyncAt: null,
    error: null,
  });

  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const bumpData = useCallback(() => setDataVersion((v) => v + 1), []);

  const refreshCounts = useCallback(async () => {
    const c = await countByStatus();
    setSync((s) => ({ ...s, pending: c.pending, rejected: c.rejected }));
  }, []);

  const loadShopInfo = useCallback(async () => {
    try {
      const raw = await kvGet('subscription');
      setSubscription(raw ? (JSON.parse(raw) as Subscription | null) : null);
      const [b, cur, sel] = await Promise.all([kvGet('branches'), kvGet('branch'), kvGet('branch_sel')]);
      setBranches(b ? (JSON.parse(b) as { id: string; name: string }[]) : []);
      setSellBranch(cur ? (JSON.parse(cur) as { id: string; name: string } | null) : null);
      setBranchSelState(sel || null);
    } catch {
      /* keep what we had */
    }
  }, []);

  const runSync = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    setSync((x) => ({ ...x, syncing: true }));
    try {
      await syncNow({ apiUrl: s.apiUrl, token: s.token, deviceId: s.deviceId });
      const c = await countByStatus();
      setSync((x) => ({
        ...x,
        reachable: true,
        syncing: false,
        pending: c.pending,
        rejected: c.rejected,
        lastSyncAt: new Date().toISOString(),
        error: null,
      }));
      await loadShopInfo();
      bumpData();
    } catch (e) {
      const c = await countByStatus();
      setSync((x) => ({
        ...x,
        reachable: e instanceof ApiError && !e.isNetwork ? true : false,
        syncing: false,
        pending: c.pending,
        rejected: c.rejected,
        error: describeSyncError(e),
      }));
    }
  }, [bumpData, loadShopInfo]);

  // ---- restore the saved login on app start ----
  useEffect(() => {
    (async () => {
      const [saved, url] = await Promise.all([readJson<Session>(SESSION_KEY), SecureStore.getItemAsync(URL_KEY)]);
      if (url) setSavedApiUrl(url);
      // the server address is part of the build; ignore any older address saved on the phone
      if (saved) setSession(API_URL ? { ...saved, apiUrl: API_URL } : saved);
      await refreshCounts();
      await loadShopInfo();
      setReady(true);
    })();
  }, [refreshCounts, loadShopInfo]);

  // ---- keep trying to sync: on login, on a timer, when the app returns, when the network comes back ----
  useEffect(() => {
    // an owner who has not created the shop yet has nothing to sync
    if (!session || !session.user.businessId) return;
    runSync();
    const timer = setInterval(runSync, SYNC_EVERY_MS);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') runSync();
    });
    let wasConnected: boolean | null = null;
    const netSub = NetInfo.addEventListener((state) => {
      const connected = !!state.isConnected;
      if (connected && wasConnected === false) runSync();
      wasConnected = connected;
    });
    return () => {
      clearInterval(timer);
      appSub.remove();
      netSub();
    };
  }, [session, runSync]);

  const login = useCallback(async (apiUrlInput: string, identifier: string, password: string) => {
    const apiUrl = API_URL || normalizeBaseUrl(apiUrlInput);
    if (!apiUrl) throw new Error('This app was built without a server address. Rebuild it with EXPO_PUBLIC_API_URL set.');

    const res = await api.login(apiUrl, identifier, password);
    await finishLogin(apiUrl, res);
  }, []);

  /** Everything after the server accepted the person: checks, this phone's identity, saving the session. */
  const finishLogin = useCallback(async (apiUrl: string, res: LoginResponse) => {
    if (res.user.role === 'SUPER_ADMIN') {
      throw new Error('Super admin accounts use the web dashboard. Sign in with an owner or cashier account.');
    }
    if (!res.user.businessId) {
      if (res.user.role !== 'OWNER') throw new Error('This account has no shop. Ask the owner.');
      // An owner in the middle of signing up: confirm the email, then create the shop. No phone setup or syncing yet.
      const early: Session = { apiUrl, token: res.accessToken, user: res.user, businessName: '', deviceId: '', deviceCode: '' };
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(early));
      setSession(early);
      return;
    }

    // Sales from another business still waiting on this phone must never be lost or mixed in.
    const storedBusiness = await kvGet('business_id');
    if (storedBusiness && storedBusiness !== res.user.businessId) {
      const { pending, rejected } = await countByStatus();
      if (pending + rejected > 0) {
        throw new Error(
          'This phone still has unsent sales from another business. Sign back in to that business and let them sync first.',
        );
      }
      await wipeAll();
    }

    // Each phone keeps one id for life; the server turns it into a short code (D1, D2, ...) for receipt numbers.
    let deviceId = await SecureStore.getItemAsync(DEVICE_KEY);
    if (!deviceId) {
      deviceId = Crypto.randomUUID();
      await SecureStore.setItemAsync(DEVICE_KEY, deviceId);
    }
    const deviceName = `${Constants.deviceName ?? 'Phone'}`;
    let device;
    try {
      device = await api.registerDevice(apiUrl, res.accessToken, deviceId, deviceName);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        // This phone's id is registered to a different business: start a fresh identity.
        deviceId = Crypto.randomUUID();
        await SecureStore.setItemAsync(DEVICE_KEY, deviceId);
        device = await api.registerDevice(apiUrl, res.accessToken, deviceId, deviceName);
      } else {
        throw e;
      }
    }

    await kvSet('business_id', res.user.businessId);
    await SecureStore.setItemAsync(URL_KEY, apiUrl);
    const next: Session = {
      apiUrl,
      token: res.accessToken,
      user: res.user,
      businessName: res.user.businessName ?? 'My Business',
      deviceId: device.deviceId,
      deviceCode: device.code,
    };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    setSavedApiUrl(apiUrl);
    if (res.subscription) {
      await kvSet('subscription', JSON.stringify(res.subscription));
      setSubscription(res.subscription);
    }
    setSession(next);
  }, []);

  const signup = useCallback(
    async (input: { ownerName: string; email: string; password: string; acceptTerms: boolean }) => {
      if (!API_URL) throw new Error('This app was built without a server address. Rebuild it with EXPO_PUBLIC_API_URL set.');
      const res = await api.signup(API_URL, input);
      await finishLogin(API_URL, res);
    },
    [finishLogin],
  );

  const markEmailVerified = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    const next: Session = { ...s, user: { ...s.user, emailVerified: true } };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const createShop = useCallback(
    async (input: ShopInput) => {
      const s = sessionRef.current;
      if (!s) throw new Error('Please sign in again.');
      const res = await api.createShop(s.apiUrl, s.token, input);
      await finishLogin(s.apiUrl, res);
    },
    [finishLogin],
  );

  const register = useCallback(async (apiUrlInput: string, input: RegisterInput) => {
    const apiUrl = API_URL || normalizeBaseUrl(apiUrlInput);
    if (!apiUrl) throw new Error('This app was built without a server address. Rebuild it with EXPO_PUBLIC_API_URL set.');
    const res = await api.register(apiUrl, input);
    await finishLogin(apiUrl, res);
  }, [finishLogin]);

  /** Owner: switch the branch they work in. Waiting sales upload first, so each is recorded under the branch it was made in. */
  const chooseBranch = useCallback(
    async (id: string | null): Promise<string | null> => {
      const s = sessionRef.current;
      if (!s) return null;
      try {
        await syncNow({ apiUrl: s.apiUrl, token: s.token, deviceId: s.deviceId });
      } catch {
        /* checked below */
      }
      const c = await countByStatus();
      if (c.pending > 0) return 'Some sales have not uploaded yet. Connect to the internet and try again, so they are counted for the right branch.';
      await kvSet('branch_sel', id ?? '');
      setBranchSelState(id);
      await runSync();
      return null;
    },
    [runSync],
  );

  const logout = useCallback(async () => {
    await kvSet('branch_sel', '');
    setBranchSelState(null);
    resetEmailState();
    // Local sales stay in the phone's database; only the login is removed.
    await SecureStore.deleteItemAsync(SESSION_KEY);
    setSession(null);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      session,
      savedApiUrl,
      sync,
      dataVersion,
      subscription,
      login,
      signup,
      markEmailVerified,
      createShop,
      register,
      logout,
      syncNow: runSync,
      retryRejected: async () => {
        await retryRejected();
        await refreshCounts();
        await runSync();
      },
      refreshCounts,
      bumpData,
      branches,
      branchSel,
      sellBranch,
      chooseBranch,
    }),
    [ready, session, savedApiUrl, sync, dataVersion, subscription, login, signup, markEmailVerified, createShop, register, logout, runSync, refreshCounts, bumpData, branches, branchSel, sellBranch, chooseBranch],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
