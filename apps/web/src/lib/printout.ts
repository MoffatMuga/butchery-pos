import { printerName, printThermal } from './thermal';

function browserPrint(text: string): boolean {
  const w = window.open('', '_blank', 'width=380,height=640');
  if (!w) return false;
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  w.document.write(`<!doctype html><title>Receipt</title><style>@page{margin:4mm}body{margin:0}pre{font:13px/1.35 ui-monospace,Menlo,Consolas,monospace;margin:0;white-space:pre}</style><pre>${esc}</pre>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 200);
  return true;
}

/** Print on the connected thermal printer, or through the browser's print dialog. Returns a message if it failed. */
export async function printReceiptText(text: string): Promise<string | null> {
  if (printerName()) {
    try {
      await printThermal(text);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Could not print.';
    }
  }
  return browserPrint(text) ? null : 'Your browser blocked the print window. Allow pop-ups for this site.';
}
