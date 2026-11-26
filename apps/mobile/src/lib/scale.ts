/**
 * The app only ever talks to a `Scale`. Today that is a simulator, so the whole
 * sell-and-print flow can be demoed with no hardware. When the real scale
 * arrives, a BluetoothScale (or an ESP32 bridge) implements this same interface
 * and nothing else in the app changes.
 */
export interface ScaleReading {
  grams: number;
  /** false while the weight is still settling, like the "stable" light on a real scale */
  stable: boolean;
}

export interface Scale {
  readonly name: string;
  /** true for the demo scale, so the UI can show its simulator controls */
  readonly simulated: boolean;
  getReading(): ScaleReading;
  subscribe(listener: (reading: ScaleReading) => void): () => void;
  /** Zero the scale (put a tray on, press tare) */
  tare(): void;
}

const SETTLE_MS = 600;

export class SimulatedScale implements Scale {
  readonly name = 'Demo scale (simulated)';
  readonly simulated = true;

  private grams = 0;
  private stable = true;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<(r: ScaleReading) => void>();

  getReading(): ScaleReading {
    return { grams: this.grams, stable: this.stable };
  }

  subscribe(listener: (r: ScaleReading) => void): () => void {
    this.listeners.add(listener);
    listener(this.getReading());
    return () => {
      this.listeners.delete(listener);
    };
  }

  tare() {
    this.setGrams(0);
  }

  /** Simulator control: "put this much meat on the scale" */
  setGrams(grams: number) {
    const next = Math.max(0, Math.min(100_000, Math.round(grams)));
    if (next === this.grams) return;
    this.grams = next;
    this.stable = false;
    this.emit();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.stable = true;
      this.emit();
    }, SETTLE_MS);
  }

  addGrams(delta: number) {
    this.setGrams(this.grams + delta);
  }

  private emit() {
    const reading = this.getReading();
    this.listeners.forEach((l) => l(reading));
  }
}

let current: Scale = new SimulatedScale();

export function getScale(): Scale {
  return current;
}

/** Swap in a real scale driver later */
export function setScale(scale: Scale) {
  current = scale;
}
