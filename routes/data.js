import express from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { Op } from 'sequelize';
import { Readable } from 'node:stream';
import Entry from '../models/Entry.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';
import { requestContext } from '../services/context.js';
import { allowedChanges, billedLock } from '../services/entryRules.js';
import { ledgerLines, statement, summary } from '../services/ledger.js';
import { history } from './history.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const COLUMNS = { lrNo: 'LR No', date: 'Date', customer: 'Customer', plant: 'Plant', vehicleNo: 'Vehicle No', vehicleType: 'Vehicle Type',
  origin: 'Origin', destination: 'Destination', driverNo: 'Driver No', broker: 'Broker', lorryHire: 'Lorry Hire', advance: 'Advance',
  freight: 'Freight', lrCharges: 'LR Charges', ewayBillNo: 'E-way Bill No', invoiceNo: 'Invoice No', billNo: 'Bill No',
  invoiceAmount: 'Billed Amount', pod: 'POD', paymentStatus: 'Payment Status', paymentDate: 'Payment Date', remarks: 'Remarks' };
const EXPORT_ONLY = { balance: 'Balance', margin: 'Margin', approvalStatus: 'CMD Approval' };
const NUMBERS = new Set(['lorryHire', 'advance', 'freight', 'lrCharges', 'invoiceAmount', 'balance', 'margin']);
const DATES = new Set(['date', 'paymentDate']);
// Stop spreadsheet apps from running cell text as a formula.
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

async function send(res, name, header, rows, format) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(name);
  sheet.columns = Object.entries(header).map(([key, title]) => ({ key, header: title, width: 18 }));
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(Object.fromEntries(Object.keys(header).map((k) =>
    [k, NUMBERS.has(k) && row[k] != null ? Number(row[k]) : safe(row[k] ?? '')]))));
  const csv = format === 'csv';
  res.attachment(`${name}.${csv ? 'csv' : 'xlsx'}`);
  res.send(Buffer.from(await book[csv ? 'csv' : 'xlsx'].writeBuffer()));
}

router.get('/export/:type', verifyToken, authorizeRoles('admin', 'transport', 'billing'), async (req, res) => {
  const { type } = req.params;
  const { format, from, to, partyType, party } = req.query;
  try {
    if (type === 'entries') {
      const where = from || to ? { date: { ...(from && { [Op.gte]: from }), ...(to && { [Op.lte]: to }) } } : undefined;
      return await send(res, 'transport-sheet', { ...COLUMNS, ...EXPORT_ONLY }, await Entry.findAll({ where, order: [['date', 'ASC']], raw: true }), format);
    }
    if (type === 'ledger') {
      if (req.user.role === 'transport') return res.status(403).json({ message: 'Ledger export is for billing and admin.' });
      const lines = await ledgerLines(partyType === 'broker' ? 'broker' : 'customer');
      const header = party ? { date: 'Date', particulars: 'Particulars', debit: 'Debit', credit: 'Credit', balance: 'Balance' }
        : { party: 'Party', debit: 'Debit', credit: 'Credit', balance: 'Balance' };
      return await send(res, 'ledger', header, party ? statement(lines, String(party)) : summary(lines), format);
    }
    if (type === 'history') {
      const rows = (await history({ ...req.query, limit: 5000 }, req.user.role)).map((r) => ({ ...r, when: new Date(r.createdAt).toISOString(), changes: JSON.stringify(r.changes) }));
      return await send(res, 'history', { when: 'When', user: 'Who', action: 'Action', model: 'Record type', recordId: 'Record', changes: 'Changes' }, rows, format);
    }
    res.status(404).json({ message: 'Unknown export.' });
  } catch { res.status(500).json({ message: 'Export failed.' }); }
});

const cell = (key, value) => {
  let v = value?.result ?? value?.text ?? value;
  if (v == null || v === '') return undefined;
  if (DATES.has(key)) {
    const dmy = String(v).match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    const iso = v instanceof Date ? v.toISOString().slice(0, 10) : dmy ? `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}` : String(v).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(Date.parse(iso)) || new Date(iso).toISOString().slice(0, 10) !== iso) throw new Error(`${COLUMNS[key]} is not a valid date`);
    return iso;
  }
  if (NUMBERS.has(key)) {
    const n = Number(String(v).replace(/,/g, ''));
    if (!Number.isFinite(n)) throw new Error(`${COLUMNS[key]} is not a number`);
    return n;
  }
  return String(v).trim();
};

async function readSheet(file) {
  const book = new ExcelJS.Workbook();
  if (/\.csv$/i.test(file.originalname)) await book.csv.read(Readable.from(file.buffer), { map: (v) => v });
  else await book.xlsx.load(file.buffer);
  const sheet = book.worksheets[0];
  if (!sheet) return [];
  const byTitle = Object.fromEntries(Object.entries(COLUMNS).map(([k, t]) => [t.toLowerCase(), k]));
  const keys = [];
  sheet.getRow(1).eachCell((c, i) => { keys[i] = byTitle[String(c.value).trim().toLowerCase()]; });
  if (!keys.includes('lrNo')) throw Object.assign(new Error('The first row must have an "LR No" column. Export the sheet to get the right headings.'), { status: 400 });
  const rows = [];
  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const data = {}; let error;
    keys.forEach((key, i) => {
      if (!key) return;
      try { const v = cell(key, row.getCell(i).value); if (v !== undefined) data[key] = v; } catch (e) { error = e.message; }
    });
    rows.push({ line: n, data, error });
  });
  return rows;
}

// ?commit=true saves; without it the file is only checked. Rows match on LR No. Blank cells keep the current value.
router.post('/import/entries', verifyToken, authorizeRoles('admin', 'transport'), upload.single('file'), requestContext, async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose an .xlsx or .csv file.' });
  try {
    const rows = await readSheet(req.file);
    if (!rows.length) return res.status(400).json({ message: 'The file has no data rows.' });
    if (rows.length > 2000) return res.status(400).json({ message: 'Import up to 2000 rows at a time.' });
    const errors = []; const creates = []; const updates = []; const seen = new Set();
    for (const { line, data, error } of rows) {
      const reject = (message) => errors.push({ line, message });
      const lr = data.lrNo?.toLowerCase();
      if (error) { reject(error); continue; }
      if (!lr) { reject('LR No is missing'); continue; }
      if (seen.has(lr)) { reject('LR No appears twice in the file'); continue; }
      seen.add(lr);
      const found = await Entry.findAll({ where: { lrNo: data.lrNo } });
      if (found.length > 1) { reject('More than one saved entry has this LR No; edit it on screen'); continue; }
      const changes = allowedChanges(data, req.user.role);
      if (changes.freight !== undefined) changes.freightRate = changes.freight;
      if (!found.length) {
        if (!changes.date || !changes.vehicleNo) { reject('New rows need Date and Vehicle No'); continue; }
        creates.push({ ...changes, month: changes.date.slice(0, 7), createdBy: req.user.id });
      } else if (billedLock(found[0], changes, req.user.role)) reject('Already billed; ask billing to change amounts');
      else updates.push([found[0], { ...changes, updatedBy: req.user.id }]);
    }
    const report = { toCreate: creates.length, toUpdate: updates.length, errors, saved: false };
    if (req.query.commit !== 'true') return res.json(report);
    if (errors.length) return res.status(400).json({ ...report, message: 'Fix the rows with errors, then import again.' });
    await Entry.sequelize.transaction(async (transaction) => {
      for (const row of creates) await Entry.create(row, { transaction });
      for (const [entry, changes] of updates) await entry.update(changes, { transaction });
    });
    res.json({ ...report, saved: true });
  } catch (e) { res.status(e.status || 500).json({ message: e.status ? e.message : 'Import failed. Nothing was saved.' }); }
});
export default router;
