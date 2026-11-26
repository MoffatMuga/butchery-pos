import { Share } from 'react-native';
import { Receipt, receiptText } from './receipt';

/**
 * Like the scale, the printer sits behind an interface. The demo "printer" just
 * confirms the job (the receipt is shown on screen). A Bluetooth ESC/POS printer
 * will implement the same interface later, using buildReceiptLines() for its content.
 */
export interface Printer {
  readonly name: string;
  readonly simulated: boolean;
  print(receipt: Receipt): Promise<void>;
}

export class PreviewPrinter implements Printer {
  readonly name = 'Receipt preview (no printer yet)';
  readonly simulated = true;

  async print(_receipt: Receipt): Promise<void> {
    // Nothing to send anywhere: the receipt screen renders the same text a thermal printer would print.
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
}

let current: Printer = new PreviewPrinter();

export function getPrinter(): Printer {
  return current;
}

export function setPrinter(printer: Printer) {
  current = printer;
}

/** Send the receipt as text through the phone's share sheet (WhatsApp, SMS, ...). */
export async function shareReceipt(receipt: Receipt): Promise<void> {
  await Share.share({ message: receiptText(receipt) });
}
