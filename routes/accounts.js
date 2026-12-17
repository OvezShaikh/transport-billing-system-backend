import express from 'express';
import BankAccount from '../models/BankAccount.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();
router.use(verifyToken, authorizeRoles('admin', 'billing'));

// Free IFSC directory. It confirms the branch exists, not who owns the account.
async function branchOf(ifsc) {
  try {
    const res = await fetch(`https://ifsc.razorpay.com/${ifsc}`, { signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return { missing: true };
    const d = res.ok ? await res.json() : {};
    return { bankName: d.BANK || null, branch: d.BRANCH || null };
  } catch { return {}; }
}

router.get('/', async (_req, res) => {
  try { res.json(await BankAccount.findAll({ order: [['party', 'ASC']] })); }
  catch { res.status(500).json({ message: 'Unable to load accounts.' }); }
});

router.post('/', async (req, res) => {
  const b = req.body || {};
  const data = {
    partyType: b.partyType, party: String(b.party || '').trim(), holderName: String(b.holderName || '').trim(),
    accountNumber: String(b.accountNumber || '').replace(/\s/g, ''), ifsc: String(b.ifsc || '').trim().toUpperCase(),
  };
  if (!['customer', 'broker'].includes(data.partyType) || !data.party || !data.holderName) return res.status(400).json({ message: 'Party type, party and account holder name are required.' });
  if (!/^\d{9,18}$/.test(data.accountNumber)) return res.status(400).json({ message: 'Account number must be 9 to 18 digits.' });
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(data.ifsc)) return res.status(400).json({ message: 'IFSC must look like HDFC0001234.' });
  try {
    const { missing, ...branch } = await branchOf(data.ifsc);
    if (missing) return res.status(400).json({ message: 'No bank branch has this IFSC.' });
    res.status(201).json(await BankAccount.create({ ...data, ...branch, createdBy: req.user.id }));
  } catch { res.status(500).json({ message: 'Unable to save account.' }); }
});

// Manual verification: record the proof (test-transfer UTR, cancelled cheque) that was checked.
router.patch('/:id/verification', async (req, res) => {
  const { status } = req.body || {};
  const reference = String(req.body?.reference || '').trim();
  if (!['verified', 'rejected'].includes(status) || !reference) return res.status(400).json({ message: 'Give a status and the reference you checked.' });
  try {
    const row = await BankAccount.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Account not found.' });
    if (row.createdBy === req.user.id && req.user.role !== 'admin') return res.status(403).json({ message: 'Someone else must verify an account you added.' });
    res.json(await row.update({ status, verificationReference: reference, verifiedBy: req.user.id, verifiedAt: new Date() }));
  } catch { res.status(500).json({ message: 'Unable to update account.' }); }
});
export default router;
