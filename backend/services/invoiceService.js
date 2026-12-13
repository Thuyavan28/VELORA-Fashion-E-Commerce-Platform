const PDFDocument = require('pdfkit');
const brand = require('../config/brand');
const money = value => `INR ${(value / 100).toFixed(2)}`;
function invoice(order, stream) {
  const doc = new PDFDocument({ margin: 48, size: 'A4', info: { Title: `${brand.name} ${order.invoiceNumber}` } });
  doc.pipe(stream);
  const heading = () => {
    doc.fontSize(28).fillColor('#111827').text(brand.name);
    doc.fontSize(10).fillColor('#64748B').text(brand.tagline).moveDown();
  };
  heading();
  doc.fillColor('#111827').fontSize(18).text('Invoice');
  doc.fontSize(10).text(`Invoice: ${order.invoiceNumber}`).text(`Order: ${order.orderNumber}`).text(`Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`);
  doc.moveDown().text('Deliver to', { underline: true });
  const a = order.shippingAddress;
  doc.text(a.recipientName).text([a.line1, a.line2, a.city, a.state, a.postalCode, a.country].filter(Boolean).join(', ')).text(a.phone);
  doc.moveDown();
  for (const item of order.items) {
    if (doc.y > 650) { doc.addPage(); heading(); }
    doc.fontSize(11).text(item.name);
    doc.fontSize(9).fillColor('#64748B').text(`${item.selectedSize} / ${item.selectedColor} | Qty ${item.quantity} | Unit ${money(item.unitPrice)} | Line ${money(item.unitPrice * item.quantity)}`).fillColor('#111827').moveDown();
  }
  if (doc.y > 620) doc.addPage();
  doc.moveDown().fontSize(11).text(`Original subtotal: ${money(order.subtotal)}`)
    .text(`Discount: -${money(order.discount)}`).text(`Delivery: ${money(order.shippingCharge)}`)
    .text(`Additional tax: ${money(order.tax)}`).fontSize(15).text(`Total: ${money(order.totalAmount)}`)
    .fontSize(9).moveDown().text(`Payment reference: ${order.razorpayPaymentId || 'Pending'}`)
    .text('Simulated purchase. No funds were transferred.');
  doc.end();
}
module.exports = { invoice };
