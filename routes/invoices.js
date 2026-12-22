import express from 'express';
import { Op } from 'sequelize';
import ExcelJS from 'exceljs';
import Entry from '../models/Entry.js';
import Invoice from '../models/Invoice.js';
import InvoiceEntry from '../models/InvoiceEntry.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';
import { isApproved } from '../services/calc.js';
import { UNOSTAR_LOGO_BASE64 } from '../assets/unostarLogo.js';

const router = express.Router();
const billingRoles = [verifyToken, authorizeRoles('admin', 'billing')];
const round = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const validDate = (v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(v)));
const cleanLine = (line) => ({
  description: String(line.description || '').trim().slice(0, 500),
  hsnSac: String(line.hsnSac || '996511').trim().slice(0, 20),
  quantity: Number(line.quantity ?? 1),
  rate: Number(line.rate ?? 0),
  taxableValue: Number(line.taxableValue ?? (Number(line.quantity ?? 1) * Number(line.rate ?? 0))),
});
function totals(body) {
  const lines = (Array.isArray(body.lineItems) ? body.lineItems : []).map(cleanLine);
  if (!lines.length || lines.some(x => !x.description || !Number.isFinite(x.quantity) || x.quantity < 0 || !Number.isFinite(x.rate) || x.rate < 0 || !Number.isFinite(x.taxableValue) || x.taxableValue < 0)) {
    throw new Error('Add valid invoice line items with descriptions, quantities and amounts.');
  }
  const calculated = round(lines.reduce((sum, x) => sum + x.taxableValue, 0));
  const override = body.taxableOverride === '' || body.taxableOverride == null ? null : Number(body.taxableOverride);
  if (override != null && (!Number.isFinite(override) || override < 0)) throw new Error('Taxable value override must be a valid non-negative amount.');
  const taxableValue = override == null ? calculated : round(override);
  const rate = Number(body.taxRate ?? 18);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('GST rate must be between 0 and 100.');
  const mode = body.taxMode === 'IGST' ? 'IGST' : 'CGST_SGST';
  const cgstAmount = mode === 'CGST_SGST' ? round(taxableValue * rate / 200) : 0;
  const sgstAmount = mode === 'CGST_SGST' ? round(taxableValue * rate / 200) : 0;
  const igstAmount = mode === 'IGST' ? round(taxableValue * rate / 100) : 0;
  return { lineItems: lines, taxableValue, taxableOverride: override, taxRate: rate, taxMode: mode, cgstAmount, sgstAmount, igstAmount, totalAmount: round(taxableValue + cgstAmount + sgstAmount + igstAmount) };
}
const safeInvoice = (invoice) => invoice.get({ plain: true });

router.get('/source-entries', ...billingRoles, async (req, res) => {
  try {
    const where = {};
    if (req.query.customer) where.customer = req.query.customer;
    if (req.query.from || req.query.to) where.date = { ...(req.query.from && { [Op.gte]: req.query.from }), ...(req.query.to && { [Op.lte]: req.query.to }) };
    const rows = await Entry.findAll({ where, order: [['date','ASC'],['id','ASC']] });
    const linked = await InvoiceEntry.findAll({ attributes: ['entryId'], raw: true });
    const used = new Set(linked.map(x => Number(x.entryId)));
    res.json(rows.filter(row => isApproved(row) && !used.has(Number(row.id))));
  } catch { res.status(500).json({ message: 'Unable to load approved unbilled entries.' }); }
});

router.get('/', ...billingRoles, async (_req, res) => {
  try { res.json(await Invoice.findAll({ order: [['invoiceDate','DESC'],['id','DESC']] })); }
  catch { res.status(500).json({ message: 'Unable to load invoices.' }); }
});

router.get('/:id', ...billingRoles, async (req, res) => {
  try {
    const row = await Invoice.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Invoice not found.' });
    res.json(safeInvoice(row));
  } catch { res.status(500).json({ message: 'Unable to load invoice.' }); }
});

router.post('/drafts', ...billingRoles, async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body.entryIds) ? req.body.entryIds : []).map(Number).filter(Number.isInteger))];
  if (!ids.length) return res.status(400).json({ message: 'Select at least one approved transport entry.' });
  if (!validDate(req.body.invoiceDate) || !validDate(req.body.periodFrom) || !validDate(req.body.periodTo) || !validDate(req.body.dueDate)) return res.status(400).json({ message: 'Invoice dates must use YYYY-MM-DD.' });
  try {
    const entries = await Entry.findAll({ where: { id: { [Op.in]: ids } }, order: [['date','ASC'],['id','ASC']] });
    if (entries.length !== ids.length) return res.status(400).json({ message: 'One or more selected transport entries could not be found.' });
    if (entries.some(e => !isApproved(e))) return res.status(409).json({ message: 'Only CMD-approved entries can be invoiced.' });
    const customers = [...new Set(entries.map(e => String(e.customer || '').trim()).filter(Boolean))];
    if (customers.length !== 1) return res.status(400).json({ message: 'An invoice can contain entries for one customer only.' });
    const existing = await InvoiceEntry.findAll({ where: { entryId: { [Op.in]: ids } }, raw: true });
    if (existing.length) return res.status(409).json({ message: 'Some selected entries are already linked to an invoice.' });
    const lineItems = entries.flatMap(e => {
      const trip = [{ description: 'Transportation - ' + (e.vehicleType || 'Vehicle') + ' | LR ' + e.lrNo + ' | ' + (e.origin || '') + ' to ' + (e.destination || ''), hsnSac: req.body.hsnSac || '996511', quantity: 1, rate: Number(e.freight ?? e.freightRate ?? 0), taxableValue: Number(e.freight ?? e.freightRate ?? 0), lrNo: e.lrNo, vehicleNo: e.vehicleNo, date: e.date }];
      if (Number(e.lrCharges || 0) > 0) trip.push({ description: 'Loading / LR charges - LR ' + e.lrNo, hsnSac: req.body.hsnSac || '996511', quantity: 1, rate: Number(e.lrCharges), taxableValue: Number(e.lrCharges), lrNo: e.lrNo, vehicleNo: e.vehicleNo, date: e.date });
      return trip;
    });
    const amounts = totals({ lineItems, taxRate: req.body.taxRate ?? 18, taxMode: req.body.taxMode || 'CGST_SGST' });
    const row = await Invoice.create({
      customer: customers[0], invoiceDate: req.body.invoiceDate || new Date().toISOString().slice(0,10),
      dueDate: req.body.dueDate || null, periodFrom: req.body.periodFrom || null, periodTo: req.body.periodTo || null,
      billFormat: req.body.billFormat || 'standard', placeOfSupply: req.body.placeOfSupply || null,
      customerGstin: req.body.customerGstin || null, customerAddress: req.body.customerAddress || null, shipTo: req.body.shipTo || null,
      supplierName: req.body.supplierName || 'UNOSTAR VALUE CHAIN', supplierGstin: req.body.supplierGstin || null,
      supplierAddress: req.body.supplierAddress || null, supplierPan: req.body.supplierPan || null,
      bankDetails: req.body.bankDetails || null, hsnSac: req.body.hsnSac || '996511',
      amountInWords: req.body.amountInWords || null, remarks: req.body.remarks || null,
      sourceEntryIds: ids, createdBy: req.user.id, ...amounts,
    });
    res.status(201).json(row);
  } catch (e) { res.status(400).json({ message: e.message || 'Unable to create invoice draft.' }); }
});

router.post('/manual-drafts', ...billingRoles, async (req, res) => {
  try {
    const customer = String(req.body.customer || '').trim();
    if (!customer) return res.status(400).json({ message: 'Customer name is required.' });
    if (!validDate(req.body.invoiceDate)) return res.status(400).json({ message: 'Invoice date must use YYYY-MM-DD.' });
    const amounts = totals({ lineItems: req.body.lineItems, taxRate: req.body.taxRate ?? 18, taxMode: req.body.taxMode || 'CGST_SGST', taxableOverride: req.body.taxableOverride });
    const row = await Invoice.create({
      customer, invoiceDate: req.body.invoiceDate || new Date().toISOString().slice(0,10),
      dueDate: req.body.dueDate || null, periodFrom: req.body.periodFrom || null, periodTo: req.body.periodTo || null,
      billFormat: req.body.billFormat || 'warehouse', placeOfSupply: req.body.placeOfSupply || null,
      customerGstin: req.body.customerGstin || null, customerAddress: req.body.customerAddress || null, shipTo: req.body.shipTo || null,
      supplierName: req.body.supplierName || 'UNOSTAR VALUE CHAIN', supplierGstin: req.body.supplierGstin || null,
      supplierAddress: req.body.supplierAddress || null, supplierPan: req.body.supplierPan || null,
      bankDetails: req.body.bankDetails || null, hsnSac: req.body.hsnSac || '996511',
      amountInWords: req.body.amountInWords || null, remarks: req.body.remarks || null,
      sourceEntryIds: [], createdBy: req.user.id, ...amounts,
    });
    res.status(201).json(row);
  } catch (e) { res.status(400).json({ message: e.message || 'Unable to create manual invoice draft.' }); }
});

router.patch('/:id', ...billingRoles, async (req, res) => {
  try {
    const row = await Invoice.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Invoice not found.' });
    if (row.status !== 'Draft') return res.status(409).json({ message: 'Finalised invoices cannot be edited. Create a revision or credit note instead.' });
    const fields = ['invoiceDate','dueDate','periodFrom','periodTo','placeOfSupply','customerGstin','customerAddress','shipTo','supplierName','supplierGstin','supplierAddress','supplierPan','bankDetails','hsnSac','amountInWords','remarks','billFormat'];
    const patch = Object.fromEntries(fields.filter(k => Object.prototype.hasOwnProperty.call(req.body,k)).map(k => [k, req.body[k]]));
    if (req.body.lineItems || Object.prototype.hasOwnProperty.call(req.body,'taxRate') || Object.prototype.hasOwnProperty.call(req.body,'taxMode') || Object.prototype.hasOwnProperty.call(req.body,'taxableOverride')) {
      Object.assign(patch, totals({ lineItems: req.body.lineItems ?? row.lineItems, taxRate: req.body.taxRate ?? row.taxRate, taxMode: req.body.taxMode ?? row.taxMode, taxableOverride: Object.prototype.hasOwnProperty.call(req.body,'taxableOverride') ? req.body.taxableOverride : row.taxableOverride }));
    }
    await row.update(patch);
    res.json(row);
  } catch (e) { res.status(400).json({ message: e.message || 'Unable to update invoice draft.' }); }
});

router.post('/:id/finalise', ...billingRoles, async (req, res) => {
  try {
    const row = await Invoice.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Invoice not found.' });
    if (row.status !== 'Draft') return res.status(409).json({ message: 'This invoice is already finalised.' });
    const invoiceNo = String(req.body.invoiceNo || '').trim();
    if (!invoiceNo) return res.status(400).json({ message: 'Enter the invoice number shown in your billing format.' });
    const duplicateNo = await Invoice.findOne({ where: { invoiceNo, id: { [Op.ne]: row.id } } });
    if (duplicateNo) return res.status(409).json({ message: 'This invoice number is already in use.' });
    const ids = row.sourceEntryIds || [];
    await Invoice.sequelize.transaction(async transaction => {
      const already = await InvoiceEntry.findAll({ where: { entryId: { [Op.in]: ids } }, transaction });
      if (already.length) throw new Error('One or more transport entries have already been invoiced.');
      await InvoiceEntry.bulkCreate(ids.map(entryId => ({ invoiceId: row.id, entryId })), { transaction });
      await row.update({ invoiceNo, status: 'Finalised', finalizedAt: new Date() }, { transaction });
    });
    res.json(row);
  } catch (e) { res.status(409).json({ message: e.message || 'Unable to finalise invoice.' }); }
});

router.get('/:id/export.xlsx', ...billingRoles, async (req, res) => {
  try {
    const invoice = await Invoice.findByPk(req.params.id);
    if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Tax Invoice', { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1 } });
    const logoId = book.addImage({ base64: 'data:image/png;base64,' + UNOSTAR_LOGO_BASE64, extension: 'png' });
    sheet.addImage(logoId, 'A1:B3');
    sheet.columns = [{ width: 34 }, { width: 16 }, { width: 12 }, { width: 16 }, { width: 18 }];
    sheet.mergeCells('C1:E1'); sheet.getCell('C1').value = invoice.supplierName; sheet.getCell('C1').font = { bold: true, size: 16, color: { argb: 'FF17365D' } };
    sheet.mergeCells('C2:E2'); sheet.getCell('C2').value = 'TAX INVOICE'; sheet.getCell('C2').alignment = { horizontal: 'center' }; sheet.getCell('C2').font = { bold: true, size: 14 };
    sheet.getRow(1).height = 26; sheet.getRow(2).height = 22; sheet.getRow(3).height = 20;
    sheet.addRow(['Invoice No.', invoice.invoiceNo || 'DRAFT', 'Invoice Date', invoice.invoiceDate]);
    sheet.addRow(['Bill To', invoice.customer, 'Due Date', invoice.dueDate || '']);
    sheet.addRow(['Customer GSTIN', invoice.customerGstin || '', 'Place of Supply', invoice.placeOfSupply || '']);
    sheet.addRow(['Customer Address', invoice.customerAddress || '', 'Ship To', invoice.shipTo || '']);
    sheet.addRow(['Supplier GSTIN', invoice.supplierGstin || '', 'PAN', invoice.supplierPan || '']);
    sheet.addRow([]);
    const header = sheet.addRow(['Description / LR Details', 'HSN/SAC', 'Qty', 'Rate (₹)', 'Taxable Value (₹)']);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } }; header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17365D' } };
    (invoice.lineItems || []).forEach(x => sheet.addRow([x.description, x.hsnSac || invoice.hsnSac, x.quantity, x.rate, x.taxableValue]));
    sheet.addRow([]);
    sheet.addRow(['Taxable Value', '', '', '', Number(invoice.taxableValue)]);
    if (invoice.taxMode === 'IGST') sheet.addRow(['IGST ' + invoice.taxRate + '%', '', '', '', Number(invoice.igstAmount)]);
    else { sheet.addRow(['CGST ' + Number(invoice.taxRate)/2 + '%', '', '', '', Number(invoice.cgstAmount)]); sheet.addRow(['SGST ' + Number(invoice.taxRate)/2 + '%', '', '', '', Number(invoice.sgstAmount)]); }
    const total = sheet.addRow(['Invoice Total', '', '', '', Number(invoice.totalAmount)]); total.font = { bold: true, size: 12 };
    sheet.addRow(['Amount in Words', invoice.amountInWords || '']);
    sheet.addRow(['Bank Details', invoice.bankDetails || '']);
    sheet.addRow(['Remarks', invoice.remarks || '']);
    sheet.eachRow(row => row.eachCell(cell => { cell.alignment = { vertical: 'middle', wrapText: true }; }));
    sheet.getColumn(5).numFmt = '₹#,##0.00';
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition','attachment; filename="Invoice-' + String(invoice.invoiceNo || invoice.id).replace(/[^a-zA-Z0-9_-]/g,'_') + '.xlsx"');
    res.send(Buffer.from(await book.xlsx.writeBuffer()));
  } catch { res.status(500).json({ message: 'Unable to generate invoice workbook.' }); }
});

export default router;
