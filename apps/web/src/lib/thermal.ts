/**
 * Direct printing to a thermal (ESC/POS) receipt printer from the browser.
 * Two routes, because cheap printers differ:
 *  - Web Serial: a printer paired in the computer's Bluetooth settings (or plugged in by USB) shows up as a serial port.
 *    Works in Chrome/Edge on desktop.
 *  - Web Bluetooth (BLE): printers that advertise a Bluetooth Low Energy service. Works in Chrome/Edge on Android and desktop.
 * Not available in Safari or any iPhone browser. Callers fall back to the browser's print dialog.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Kind = 'serial' | 'ble';
interface Link {
  kind: Kind;
  name: string;
  send: (data: Uint8Array) => Promise<void>;
  close: () => Promise<void>;
}

let link: Link | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function subscribePrinter(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
export function printerName(): string | null {
  return link?.name ?? null;
}
export function canSerial(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}
export function canBle(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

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

/** The receipt text as ESC/POS bytes: shop name in bold, then the lines, then paper pushed past the tear bar */
export function escposBytes(text: string): Uint8Array {
  const lines = toPrinterText(text).split('\n');
  const out = '\x1b@' + '\x1bE\x01' + lines[0] + '\n' + '\x1bE\x00' + lines.slice(1).join('\n') + '\n\n\n\n';
  return Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xff);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function serialLink(port: any, name: string): Promise<Link> {
  if (!port.readable && !port.writable) await port.open({ baudRate: 9600 });
  return {
    kind: 'serial',
    name,
    async send(data) {
      if (!port.writable) await port.open({ baudRate: 9600 });
      const w = port.writable.getWriter();
      try {
        for (let i = 0; i < data.length; i += 256) {
          await w.write(data.slice(i, i + 256));
        }
      } finally {
        w.releaseLock();
      }
    },
    async close() {
      try {
        await port.close();
      } catch {
        /* already closed */
      }
    },
  };
}

/** Choose a paired Bluetooth printer (or USB printer) from the browser's list of serial ports */
export async function connectSerial(): Promise<void> {
  if (!canSerial()) throw new Error('This browser cannot reach printers this way.');
  const port = await (navigator as any).serial.requestPort();
  link = await serialLink(port, 'Printer');
  emit();
}

// Services that cheap BLE receipt printers are known to use
const BLE_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000fee7-0000-1000-8000-00805f9b34fb',
];

/** Choose a Bluetooth Low Energy printer */
export async function connectBle(): Promise<void> {
  if (!canBle()) throw new Error('This browser cannot use Bluetooth.');
  const device = await (navigator as any).bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES });
  const open = async () => {
    const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
    const services = await server.getPrimaryServices();
    for (const s of services) {
      const chars = await s.getCharacteristics();
      const c = chars.find((x: any) => x.properties.write || x.properties.writeWithoutResponse);
      if (c) return c;
    }
    throw new Error('This printer does not accept data over Bluetooth Low Energy. Try "Connect (paired printer)" or use the browser print instead.');
  };
  let ch = await open();
  link = {
    kind: 'ble',
    name: device.name || 'Bluetooth printer',
    async send(data) {
      try {
        if (!device.gatt.connected) ch = await open();
      } catch (e) {
        throw e;
      }
      for (let i = 0; i < data.length; i += 20) {
        const part = data.slice(i, i + 20);
        if (ch.properties.writeWithoutResponse) await ch.writeValueWithoutResponse(part);
        else await ch.writeValueWithResponse(part);
        await sleep(12);
      }
    },
    async close() {
      try {
        device.gatt.disconnect();
      } catch {
        /* ignore */
      }
    },
  };
  emit();
}

export async function disconnectPrinter(): Promise<void> {
  const l = link;
  link = null;
  emit();
  if (l) await l.close();
}

/** Print the receipt text. Throws if no printer is connected or the printer cannot be reached. */
export async function printThermal(text: string): Promise<void> {
  if (!link) throw new Error('No printer connected.');
  try {
    await link.send(escposBytes(text));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    throw new Error(`Could not reach the printer${link ? ` "${link.name}"` : ''}. Switch it on, keep it close, then reconnect it. ${msg}`.trim());
  }
}

/** A short test slip */
export async function printTest(shopName: string): Promise<void> {
  await printThermal(`${shopName}\nPrinter test\n--------------------------------\nABCDEFGHIJKLMNOPQRSTUVWXYZ\n0123456789  KES 1,250.00\n--------------------------------\nPrinter is working`);
}

/** Reconnect a serial printer the browser already has permission for (no pop-up needed) */
export async function reconnectSerial(): Promise<void> {
  if (link || !canSerial()) return;
  try {
    const ports = await (navigator as any).serial.getPorts();
    if (ports.length === 1) {
      link = await serialLink(ports[0], 'Printer');
      emit();
    }
  } catch {
    /* stays disconnected; the user can connect again */
  }
}
