import { useEffect, useState } from 'react';
import { api } from './api';

/** Whether the signed-in owner has a confirmed email. null = not known yet (or offline). Shared by the banner and the Account page. */
let known: boolean | null = null;
let email: string | null = null;
const listeners = new Set<() => void>();

export function setEmailState(confirmed: boolean, address: string | null) {
  known = confirmed;
  email = address;
  listeners.forEach((l) => l());
}

export function resetEmailState() {
  known = null;
  email = null;
  listeners.forEach((l) => l());
}

export function useEmailState(session: { apiUrl: string; token: string; user: { role: string } } | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  useEffect(() => {
    if (!session || session.user.role !== 'OWNER' || known !== null) return;
    api
      .myEmail(session.apiUrl, session.token)
      .then((r) => setEmailState(r.emailVerified, r.email))
      .catch(() => undefined);
  }, [session]);
  return { confirmed: known, email };
}
