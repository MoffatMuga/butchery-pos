import { PermissionsAndroid, Platform } from 'react-native';
import { kvGet, kvSet } from './db';
import { Printer, PreviewPrinter, setPrinter } from './printer';
import { Receipt, buildReceiptLines, WIDTH_58MM } from './receipt';

/**
 * Real thermal printing over classic Bluetooth (SPP), for 58mm ESC/POS printers such as the P58E.
 * The printer is paired once in Android's Bluetooth settings (PIN 0000), then chosen in Settings.
 *
 * The native Bluetooth module is loaded only when needed, so a phone running an older build
 * of the app shows a clear message instead of crashing.
 */

export interface PairedPrinter {
  name: string;
  address: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bt(): any {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-bluetooth-classic');
    const lib = mod.default ?? mod;
    if (!lib?.getBondedDevices) throw new Error('missing');
    return lib;
  } catch {
    throw new Error('This version of the app cannot use Bluetooth printers. Install the latest build of the app.');
  }
}

/** Never let a Bluetooth step hang forever: say which step stalled instead */
function within<T>(step: string, p: Promise<T>, ms = 8000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Bluetooth did not answer (${step}). Switch Bluetooth off and on, then try again.`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function ensurePermission(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const lib = bt();
  if (Number(Platform.Version) >= 31) {
    const perm = 'android.permission.BLUETOOTH_CONNECT' as never;
    // Only this one is needed to list paired printers and talk to them
    const have = await within('permission check', PermissionsAndroid.check(perm));
    if (!have) {
      const res = await within('permission', PermissionsAndroid.request(perm), 60_000);
      if (res !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Allow "Nearby devices" for this app: phone Settings > Apps > Kilo Pay POS > Permissions.');
      }
    }
  }
  const on = await within('bluetooth state', lib.isBluetoothEnabled());
  if (!on) throw new Error('Switch Bluetooth on to use the printer.');
}

/** Printers already paired in Android's Bluetooth settings */
export async function listPairedPrinters(): Promise<PairedPrinter[]> {
  await ensurePermission();
  const devices = (await within('paired devices', bt().getBondedDevices())) as { name?: string; address: string }[];
  return devices.map((d) => ({ name: d.name || d.address, address: d.address })).sort((a, b) => a.name.localeCompare(b.name));
}

// ---- ESC/POS ----------------------------------------------------------------------

const ESC = '\x1b';
const GS = '\x1d';

/** The printer's built-in character set is plain ASCII, so anything else is simplified */
export function toPrinterText(s: string): string {
  return s
    .replace(/[·•]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7e\n]/g, '?');
}

/** The receipt as the raw bytes (as a latin1 string) a 58mm ESC/POS printer understands */
export function escposReceipt(r: Receipt): string {
  const lines = buildReceiptLines(r, WIDTH_58MM).map(toPrinterText);
  let out = ESC + '@'; // reset
  out += ESC + 'E' + '\x01' + lines[0] + '\n' + ESC + 'E' + '\x00'; // shop name in bold
  out += lines.slice(1).join('\n') + '\n';
  out += '\n\n\n\n'; // push the paper past the tear bar
  return out;
}

export function escposTest(shopName: string): string {
  const lines = ['Printer test', toPrinterText(shopName), '--------------------------------', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789  KES 1,250.00', '--------------------------------', 'Printer is working'];
  return ESC + '@' + ESC + 'a' + '\x01' + lines.join('\n') + '\n\n\n\n' + ESC + 'a' + '\x00';
}

export class BluetoothPrinter implements Printer {
  readonly simulated = false;
  constructor(
    readonly address: string,
    private label: string,
  ) {}

  get name() {
    return this.label;
  }

  private async connect(): Promise<void> {
    const lib = bt();
    await ensurePermission();
    if (await within('connection check', lib.isDeviceConnected(this.address))) return;
    await within('connecting', lib.connectToDevice(this.address, { connectorType: 'rfcomm', secureSocket: false }), 15_000);
  }

  async sendRaw(data: string): Promise<void> {
    const lib = bt();
    const write = async () => {
      await this.connect();
      // small chunks so a cheap printer's buffer never overflows
      for (let i = 0; i < data.length; i += 256) {
        await within('sending', lib.writeToDevice(this.address, data.slice(i, i + 256), 'latin1'));
      }
    };
    try {
      await write();
    } catch (first) {
      // The printer may have gone to sleep or moved out of range: reconnect once and try again
      try {
        await lib.disconnectFromDevice(this.address).catch(() => undefined);
        await write();
      } catch {
        const msg = first instanceof Error ? first.message : '';
        throw new Error(msg.startsWith('Allow') || msg.startsWith('Switch') || msg.startsWith('Bluetooth did not') ? msg : `Could not reach the printer "${this.label}". Switch it on, keep it close to the phone and try again.`);
      }
    }
  }

  async print(receipt: Receipt): Promise<void> {
    await this.sendRaw(escposReceipt(receipt));
  }

  async printTest(shopName: string): Promise<void> {
    await this.sendRaw(escposTest(shopName));
  }
}

// ---- remembering the choice -------------------------------------------------------

export async function saveChosenPrinter(p: PairedPrinter | null): Promise<void> {
  await kvSet('printer_address', p?.address ?? '');
  await kvSet('printer_name', p?.name ?? '');
  setPrinter(p ? new BluetoothPrinter(p.address, p.name) : new PreviewPrinter());
}

/** Called when the app starts: use the printer chosen earlier */
export async function loadSavedPrinter(): Promise<void> {
  const address = await kvGet('printer_address');
  if (!address) return;
  setPrinter(new BluetoothPrinter(address, (await kvGet('printer_name')) || 'Bluetooth printer'));
}
