import * as XLSX from 'xlsx';
import PDFDocument from 'pdfkit';
import type { Report } from './reports';

// Turn a business report into a real .xlsx workbook or a PDF file.

export function payLabel(status: string): string {
  if (status === 'paid') return 'Paid online';
  if (status === 'test') return 'Test payment';
  if (status === 'refunded') return 'Refunded';
  if (status === 'failed') return 'Payment failed';
  return 'Payment pending';
}

function stockLevel(stock: number): string {
  if (stock <= 0) return 'Out of stock';
  if (stock <= 3) return 'Low stock';
  return 'In stock';
}

function summaryRows(r: Report): [string, string | number][] {
  const s = r.summary;
  return [
    ['Report period', `${r.from} to ${r.to} (${r.days} ${r.days === 1 ? 'day' : 'days'})`],
    ['Generated', r.generatedAt],
    ['— MONEY —', ''],
    ['Money made (paid orders, without cancelled or refunded orders)', s.sales],
    ['Money paid online (Paystack)', s.onlineSales],
    ['Test payments included', s.testSales],
    ['Value of goods before discount', s.subtotal],
    ['Discounts given (vouchers and price cuts)', s.discounts],
    ['Average order value', s.avgOrderValue],
    ['Orders with a voucher', s.voucherOrders],
    ['— ORDERS —', ''],
    ['Orders placed (all statuses)', s.totalOrders],
    ['Paid orders', s.paidOrders],
    ['Orders waiting for confirmation (Placed)', s.pendingOrders],
    ['Orders ready for pickup', s.readyOrders],
    ['Orders collected', s.collectedOrders],
    ['Orders cancelled', s.cancelledOrders],
    ['Orders refunded', s.refundedOrders],
    ['— GOODS TRACKING —', ''],
    ['Units sold in paid orders', s.unitsSold],
    ['Units collected by customers', s.unitsCollected],
    ['Units waiting for pickup (Placed, Confirmed, Ready)', s.unitsAwaitingPickup],
    ['— PEOPLE —', ''],
    ['New customers in this period', s.newCustomers],
    ['Customers (total)', s.totalCustomers],
    ['New vendor accounts in this period', s.newVendors],
    ['Vendors (total)', s.totalVendors],
    ['Vendor applications waiting for approval', s.pendingVendors],
    ['— REVIEWS —', ''],
    ['Reviews posted in this period', s.reviews],
    ['Average rating in this period (out of 5)', s.avgRating || 'No reviews'],
    ['— STOCK —', ''],
    ['Live products', s.liveProducts],
    ['Products with 3 or fewer in stock', s.lowStock],
    ['Products out of stock', s.outOfStock],
    ['Units in stock (live products)', s.stockUnits],
  ];
}

export function reportToXlsx(r: Report): Buffer {
  const wb = XLSX.utils.book_new();
  const add = (name: string, aoa: (string | number)[][], widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  };

  add('Summary', [['Omniseller business report'], [], ['Metric', 'Value'], ...summaryRows(r)], [58, 34]);

  add(
    'Sales by period',
    [
      ['Period', 'Orders placed', 'Paid orders', 'Sales made (NGN)', 'Discounts (NGN)', 'Units sold'],
      ...r.periods.map((p) => [p.label, p.orders, p.paidOrders, p.sales, p.discounts, p.units]),
    ],
    [14, 14, 12, 18, 16, 12],
  );

  add('Goods tracking', [['Order status', 'Orders', 'Units'], ...r.tracking.map((t) => [t.status, t.orders, t.units])], [22, 10, 10]);

  add('Top products', [['Product', 'Units sold', 'Sales made (NGN)'], ...r.topProducts.map((t) => [t.title, Number(t.qty), Number(t.revenue)])], [48, 12, 18]);

  add(
    'Orders',
    [
      ['Date', 'Order ref', 'Customer', 'Email', 'Phone', 'Status', 'Payment', 'Pickup point', 'Items', 'Units', 'Subtotal (NGN)', 'Discount (NGN)', 'Voucher', 'Total (NGN)', 'Order code'],
      ...r.orders.map((o) => [
        String(o.created_at).slice(0, 16),
        o.order_ref,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.status,
        payLabel(o.payment_status),
        o.pickup_name,
        o.items,
        Number(o.units),
        Number(o.subtotal),
        Number(o.discount),
        o.voucher_code || '',
        Number(o.total),
        o.order_code,
      ]),
    ],
    [17, 20, 20, 26, 14, 16, 14, 22, 40, 7, 14, 14, 12, 14, 10],
  );

  add(
    'Stock',
    [
      ['Product', 'Vendor', 'Price (NGN)', 'Stock', 'Stock level'],
      ...r.stock.map((p) => [p.title, p.vendor_name || 'Omniseller', Number(p.price), Number(p.stock), stockLevel(Number(p.stock))]),
    ],
    [44, 22, 14, 8, 14],
  );

  const out = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  return out;
}

// ── PDF ────────────────────────────────────────────────────────────────────────

const M = 42;
const CONTENT_W = 595.28 - M * 2;
const INK = '#1f2937';
const MUTED = '#6b7280';
const ORANGE = '#be5210';

function ngn(n: number): string {
  return 'NGN ' + Math.round(n).toLocaleString('en-US');
}

type Align = 'l' | 'r';

function drawTable(
  doc: PDFKit.PDFDocument,
  widths: number[],
  header: string[],
  rows: (string | number)[][],
  align: Align[] = [],
) {
  const total = widths.reduce((a, b) => a + b, 0);
  const rowH = 17;
  const limit = () => doc.page.height - 58;
  let y = doc.y;

  const drawRow = (cells: (string | number)[], isHeader: boolean, striped: boolean) => {
    if (y + rowH > limit()) {
      doc.addPage();
      y = doc.page.margins.top;
      if (!isHeader) drawRow(header, true, false);
    }
    if (isHeader) doc.rect(M, y, total, rowH).fill('#f3f4f6');
    else if (striped) doc.rect(M, y, total, rowH).fill('#fafaf9');

    let cx = M;
    doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(INK);
    cells.forEach((cell, i) => {
      const w = widths[i];
      const right = align[i] === 'r';
      doc.text(String(cell ?? ''), cx + 3, y + 4.5, {
        width: w - 6,
        height: rowH - 4,
        align: right ? 'right' : 'left',
        lineBreak: false,
        ellipsis: true,
      });
      cx += w;
    });
    doc.moveTo(M, y + rowH).lineTo(M + total, y + rowH).lineWidth(0.4).strokeColor('#e5e7eb').stroke();
    y += rowH;
  };

  drawRow(header, true, false);
  rows.forEach((cells, i) => drawRow(cells, false, i % 2 === 1));
  doc.y = y + 8;
}

function sectionTitle(doc: PDFKit.PDFDocument, text: string, note?: string) {
  if (doc.y + 46 > doc.page.height - 58) doc.addPage();
  doc.moveDown(0.5);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(ORANGE).text(text, M, doc.y, { width: CONTENT_W });
  if (note) doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(note, M, doc.y + 1, { width: CONTENT_W });
  doc.moveDown(0.4);
  doc.y = doc.y + 2;
}

export function reportToPdf(r: Report): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: M,
      bufferPages: true,
      info: { Title: `Omniseller business report ${r.from} to ${r.to}`, Author: 'Omniseller' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      // Header
      doc.rect(M, M, CONTENT_W, 6).fill(ORANGE);
      doc.y = M + 18;
      doc.font('Helvetica-Bold').fontSize(22).fillColor(INK).text('Omniseller', M, doc.y, { width: CONTENT_W });
      doc.font('Helvetica-Bold').fontSize(14).fillColor(ORANGE).text('Business report', M, doc.y + 2, { width: CONTENT_W });
      doc.font('Helvetica').fontSize(10).fillColor(INK).text(`Period: ${r.from} to ${r.to} (${r.days} ${r.days === 1 ? 'day' : 'days'})`, M, doc.y + 8, { width: CONTENT_W });
      doc.fontSize(8.5).fillColor(MUTED).text(`Generated ${r.generatedAt}. All money values are in Nigerian naira (NGN).`, M, doc.y + 2, { width: CONTENT_W });
      doc.moveDown(0.6);

      // At a glance
      sectionTitle(doc, 'At a glance');
      const s = r.summary;
      const glance: [string, string][] = [
        ['Money made', ngn(s.sales)],
        ['Paid orders', `${s.paidOrders} of ${s.totalOrders} orders placed`],
        ['Average order value', ngn(s.avgOrderValue)],
        ['Units sold', String(s.unitsSold)],
        ['Units collected', String(s.unitsCollected)],
        ['Units waiting for pickup', String(s.unitsAwaitingPickup)],
        ['New customers', String(s.newCustomers)],
        ['Vendor applications waiting', String(s.pendingVendors)],
      ];
      drawTable(doc, [255.64, 255.64], ['Metric', 'Value'], glance, ['l', 'r']);

      // Summary
      sectionTitle(doc, 'All numbers', 'Paid orders include test payments. Cancelled and refunded orders are left out of money made.');
      drawTable(
        doc,
        [340, 171.28],
        ['Metric', 'Value'],
        summaryRows(r)
          .slice(2)
          .map(([k, v]) => {
            const moneyKeys = ['Money', 'Average', 'Value of', 'Discounts'];
            const isMoney = moneyKeys.some((m) => String(k).startsWith(m)) && typeof v === 'number';
            return [k, typeof v === 'number' ? (isMoney ? ngn(v) : String(v)) : String(v)];
          }),
        ['l', 'r'],
      );

      // Goods tracking
      sectionTitle(doc, 'Goods tracking by order status', 'Every order in this period, from placed to collected, cancelled or refunded.');
      drawTable(
        doc,
        [255.64, 127.82, 127.82],
        ['Order status', 'Orders', 'Units'],
        r.tracking.map((t) => [t.status, t.orders, t.units]),
        ['l', 'r', 'r'],
      );

      // Sales by day or month
      sectionTitle(
        doc,
        r.granularity === 'day' ? 'Sales by day' : 'Sales by month',
        r.granularity === 'day'
          ? 'Daily totals for this period.'
          : 'Monthly totals for this period. For daily rows, download the Excel file with a shorter range.',
      );
      drawTable(
        doc,
        [105, 70, 70, 102, 90, 74.28],
        ['Period', 'Orders', 'Paid', 'Sales (NGN)', 'Discounts (NGN)', 'Units'],
        r.periods.map((p) => [
          p.label,
          p.orders,
          p.paidOrders,
          Math.round(p.sales).toLocaleString('en-US'),
          Math.round(p.discounts).toLocaleString('en-US'),
          p.units,
        ]),
        ['l', 'r', 'r', 'r', 'r', 'r'],
      );

      // Top products
      sectionTitle(doc, 'Top products by sales', 'The 20 products that made the most money in this period.');
      if (r.topProducts.length === 0) {
        doc.font('Helvetica').fontSize(9).fillColor(MUTED).text('No paid orders in this period.', M, doc.y, { width: CONTENT_W });
        doc.moveDown(0.6);
      } else {
        drawTable(
          doc,
          [311.28, 80, 120],
          ['Product', 'Units sold', 'Sales (NGN)'],
          r.topProducts.map((t) => [t.title, Number(t.qty), Math.round(Number(t.revenue)).toLocaleString('en-US')]),
          ['l', 'r', 'r'],
        );
      }

      // Orders
      sectionTitle(doc, 'Orders in this period', `The latest ${Math.min(r.orders.length, 80)} of ${r.orders.length} orders. The Excel file has every order with items and contacts.`);
      if (r.orders.length === 0) {
        doc.font('Helvetica').fontSize(9).fillColor(MUTED).text('No orders in this period.', M, doc.y, { width: CONTENT_W });
      } else {
        drawTable(
          doc,
          [84, 62, 118, 84, 72, 91.28],
          ['Order ref', 'Date', 'Customer', 'Status', 'Payment', 'Total (NGN)'],
          r.orders.slice(0, 80).map((o) => [
            o.order_ref,
            String(o.created_at).slice(0, 10),
            o.customer_name,
            o.status,
            payLabel(o.payment_status),
            Math.round(Number(o.total)).toLocaleString('en-US'),
          ]),
          ['l', 'l', 'l', 'l', 'l', 'r'],
        );
      }

      // Low stock
      const low = r.stock.filter((p) => Number(p.stock) <= 3).slice(0, 40);
      if (low.length > 0) {
        sectionTitle(doc, 'Products with 3 or fewer in stock', 'Restock these soon so customers can keep ordering.');
        drawTable(
          doc,
          [311.28, 80, 120],
          ['Product', 'Stock', 'Price (NGN)'],
          low.map((p) => [p.title, Number(p.stock), Math.round(Number(p.price)).toLocaleString('en-US')]),
          ['l', 'r', 'r'],
        );
      }

      // Page numbers
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(
          `Omniseller business report · ${r.from} to ${r.to} · page ${i + 1} of ${range.count}`,
          M,
          doc.page.height - 38,
          { width: CONTENT_W, align: 'center', lineBreak: false },
        );
      }
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
