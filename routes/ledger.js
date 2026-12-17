import express from 'express';
import LedgerVoucher from '../models/LedgerVoucher.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';
import { ledgerLines, statement, summary } from '../services/ledger.js';

const router = express.Router();
router.use(verifyToken, authorizeRoles('admin', 'billing'));
const type = (v) => (v === 'broker' ? 'broker' : 'customer');

router.get('/', async (req, res) => {
  try {
    const lines = await ledgerLines(type(req.query.partyType));
    res.json(req.query.party ? statement(lines, String(req.query.party)) : summary(lines));
  } catch { res.status(500).json({ message: 'Unable to load the ledger.' }); }
});

// Vouchers are never edited or deleted; correct a mistake with an opposite voucher.
router.post('/vouchers', async (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  const party = String(b.party || '').trim();
  if (!party || !/^\d{4}-\d{2}-\d{2}$/.test(b.date || '') || !['debit', 'credit'].includes(b.direction) || !(amount > 0)) {
    return res.status(400).json({ message: 'Party, date, debit or credit, and an amount above zero are required.' });
  }
  try {
    res.status(201).json(await LedgerVoucher.create({ partyType: type(b.partyType), party, date: b.date, direction: b.direction,
      amount, reference: b.reference || null, remarks: b.remarks || null, entryId: b.entryId || null, createdBy: req.user.id }));
  } catch { res.status(500).json({ message: 'Unable to save the voucher.' }); }
});
export default router;
