import PDFDocument from 'pdfkit';
import { money, qtyText } from './reports.logic';
import type { Statement } from './reports.service';

const RED = '#B42318';
const INK = '#1C1917';
const MUTED = '#78716C';
const LINE = '#E7E5E4';
const SHADE = '#FAF7F5';
const LEFT = 40;
const WIDTH = 515; // A4 (595) minus 40 margins

const CATEGORY: Record<string, string> = {
  STOCK_PURCHASE: 'Stock bought',
  TRANSPORT: 'Transport',
  RENT: 'Rent',
  SALARY: 'Salaries',
  ELECTRICITY: 'Electricity',
  PACKAGING: 'Packaging',
  LICENSES: 'Licences',
  REPAIRS: 'Repairs',
  OTHER: 'Other',
};

const METHOD: Record<string, string> = { CASH: 'Cash', MPESA: 'M-Pesa', CREDIT: 'Credit' };

type Col = { label: string; width: number; align?: 'left' | 'right' };

/** Draws the statement as a PDF and returns its bytes. */
export function renderStatement(s: Statement): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: `Statement ${s.from} to ${s.to}`, Author: 'Kilo Pay POS' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const unit = s.byCount ? 'Cylinders' : 'Kg';
    const bottom = () => doc.page.height - 60;
    const ensure = (h: number) => {
      if (doc.y + h > bottom()) doc.addPage();
    };

    // ---- header
    doc.rect(0, 0, doc.page.width, 8).fill(RED);
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(20).text(s.business.name, LEFT, 30, { width: WIDTH });
    doc.font('Helvetica').fontSize(10).fillColor(MUTED);
    const contact = [s.business.address, s.business.phone].filter(Boolean).join('  |  ');
    if (contact) doc.text(contact, LEFT, doc.y, { width: WIDTH });
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(13).fillColor(RED).text('Statement of sales', LEFT, doc.y);
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(`${s.from}  to  ${s.to}  (${s.days} ${s.days === 1 ? 'day' : 'days'})`, LEFT, doc.y);
    doc.fillColor(MUTED).text(`Prepared ${s.generatedAt.slice(0, 16).replace('T', ' ')} UTC`, LEFT, doc.y);
    doc.moveDown(0.8);

    const heading = (t: string) => {
      ensure(60);
      doc.moveDown(0.6);
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(t, LEFT, doc.y);
      doc.moveTo(LEFT, doc.y + 2).lineTo(LEFT + WIDTH, doc.y + 2).strokeColor(RED).lineWidth(1).stroke();
      doc.moveDown(0.5);
    };

    const table = (cols: Col[], rows: string[][], opts: { boldLast?: boolean } = {}) => {
      const drawHead = () => {
        const y = doc.y;
        doc.rect(LEFT, y, WIDTH, 18).fill(SHADE);
        let x = LEFT;
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTED);
        for (const c of cols) {
          doc.text(c.label.toUpperCase(), x + 4, y + 5, { width: c.width - 8, align: c.align ?? 'left', lineBreak: false });
          x += c.width;
        }
        doc.y = y + 20;
      };
      drawHead();
      rows.forEach((r, ri) => {
        if (doc.y + 16 > bottom()) {
          doc.addPage();
          drawHead();
        }
        const y = doc.y;
        const last = opts.boldLast && ri === rows.length - 1;
        doc.font(last ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(INK);
        let x = LEFT;
        r.forEach((cell, i) => {
          const c = cols[i];
          doc.text(cell, x + 4, y + 3, { width: c.width - 8, align: c.align ?? 'left', lineBreak: false, ellipsis: true });
          x += c.width;
        });
        doc.moveTo(LEFT, y + 15).lineTo(LEFT + WIDTH, y + 15).strokeColor(LINE).lineWidth(0.5).stroke();
        doc.y = y + 16;
      });
    };

    // ---- summary
    heading('Summary');
    const profit = s.totals.total - s.expensesTotal;
    table(
      [
        { label: 'Item', width: 335 },
        { label: 'KES', width: 180, align: 'right' },
      ],
      [
        [`Total sales (${s.totals.count} ${s.totals.count === 1 ? 'sale' : 'sales'})`, money(s.totals.total)],
        ['   Paid in cash', money(s.totals.cash)],
        ['   Paid by M-Pesa', money(s.totals.mpesa)],
        ['   Sold on credit', money(s.totals.credit)],
        ['Money received from credit customers', money(s.paymentsReceived.total)],
        ['Expenses', money(s.expensesTotal)],
        ['Sales minus expenses', money(profit)],
      ],
      { boldLast: true },
    );
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(8).fillColor(MUTED).text('Sales minus expenses is a simple figure for this period. It does not remove the cost of stock still on the shelf.', LEFT, doc.y, { width: WIDTH });

    // ---- by item
    if (s.byItem.length) {
      heading(s.byCount ? 'Sales by item' : 'Sales by item');
      table(
        [
          { label: 'Item', width: 255 },
          { label: unit, width: 120, align: 'right' },
          { label: 'KES', width: 140, align: 'right' },
        ],
        s.byItem.map((i) => [i.name, qtyText(i.qty, s.byCount), money(i.amount)]),
      );
    }

    // ---- by cashier
    if (s.byCashier.length) {
      heading('Sales by cashier');
      table(
        [
          { label: 'Cashier', width: 255 },
          { label: 'Sales', width: 120, align: 'right' },
          { label: 'KES', width: 140, align: 'right' },
        ],
        s.byCashier.map((c) => [c.name, String(c.count), money(c.total)]),
      );
    }

    // ---- expenses
    if (s.expensesByCategory.length) {
      heading('Expenses');
      table(
        [
          { label: 'Type', width: 375 },
          { label: 'KES', width: 140, align: 'right' },
        ],
        s.expensesByCategory.map((e) => [CATEGORY[e.category] ?? e.category, money(e.total)]),
      );
    }

    // ---- cash counts
    if (s.closes.length) {
      heading('Daily cash counts');
      table(
        [
          { label: 'Day', width: 90 },
          { label: 'Cashier', width: 125 },
          { label: 'Expected', width: 100, align: 'right' },
          { label: 'Counted', width: 100, align: 'right' },
          { label: 'Difference', width: 100, align: 'right' },
        ],
        s.closes.map((c) => [c.date, c.cashier, money(c.expected), money(c.counted), (c.difference > 0 ? '+' : '') + money(c.difference)]),
      );
    }

    // ---- who owes
    if (s.creditOwed.length) {
      heading('Customers who owe the shop today');
      const totalOwed = s.creditOwed.reduce((a, c) => a + c.owed, 0);
      table(
        [
          { label: 'Customer', width: 235 },
          { label: 'Phone', width: 140 },
          { label: 'Owes (KES)', width: 140, align: 'right' },
        ],
        [...s.creditOwed.map((c) => [c.name, c.phone ?? '', money(c.owed)]), ['Total owed', '', money(totalOwed)]],
        { boldLast: true },
      );
    }

    // ---- every sale
    heading(`All sales (${s.sales.length})`);
    if (s.sales.length === 0) {
      doc.font('Helvetica').fontSize(10).fillColor(MUTED).text('No sales in this period.', LEFT, doc.y);
    } else {
      table(
        [
          { label: 'Date and time', width: 88 },
          { label: 'Receipt', width: 62 },
          { label: 'Items', width: 205 },
          { label: 'Paid by', width: 52 },
          { label: 'Cashier', width: 58 },
          { label: 'KES', width: 50, align: 'right' },
        ],
        s.sales.map((x) => [x.at, x.receiptNo, x.items + (x.customer ? ` (${x.customer})` : ''), METHOD[x.method], x.cashier, money(x.total)]),
      );
    }

    // ---- footer on every page
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc.font('Helvetica').fontSize(8).fillColor(MUTED);
      doc.text(`Kilo Pay POS  |  ${s.business.name}  |  Page ${i + 1} of ${range.count}`, LEFT, doc.page.height - 36, { width: WIDTH, align: 'center', lineBreak: false });
    }
    doc.end();
  });
}
