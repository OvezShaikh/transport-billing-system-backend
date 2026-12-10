import express from 'express';
import { Op } from 'sequelize';
import MasterData from '../models/MasterData.js';
import FormulaRule from '../models/FormulaRule.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();
const categories = new Set(['customer','plant','warehouse','location','destination','vehicleType','broker','transporter','route']);
const canManage = [verifyToken, authorizeRoles('admin')];

router.get('/', verifyToken, async (req, res) => {
  try {
    const where = {};
    if (req.query.category) {
      if (!categories.has(req.query.category)) return res.status(400).json({ message: 'Unknown master-data category.' });
      where.category = req.query.category;
    }
    if (req.query.active !== 'all') where.active = true;
    const rows = await MasterData.findAll({ where, order: [['category','ASC'],['name','ASC']] });
    res.json(rows);
  } catch { res.status(500).json({ message: 'Unable to load transport setup.' }); }
});

router.post('/', ...canManage, async (req, res) => {
  try {
    const { category, name, classification, aliases = [], metadata = {}, active = true } = req.body || {};
    if (!categories.has(category) || !String(name || '').trim()) return res.status(400).json({ message: 'Valid category and name are required.' });
    const [row, created] = await MasterData.findOrCreate({
      where: { category, name: String(name).trim() },
      defaults: { classification: classification || null, aliases: Array.isArray(aliases) ? aliases : [], metadata, active: Boolean(active) }
    });
    if (!created) return res.status(409).json({ message: 'This master-data item already exists.' });
    res.status(201).json(row);
  } catch { res.status(500).json({ message: 'Unable to save master-data item.' }); }
});

router.patch('/:id', ...canManage, async (req, res) => {
  try {
    const row = await MasterData.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Master-data item not found.' });
    const allowed = ['name','classification','aliases','metadata','active'];
    const patch = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowed.includes(key)));
    await row.update(patch);
    res.json(row);
  } catch { res.status(500).json({ message: 'Unable to update master-data item.' }); }
});

router.get('/formulas', verifyToken, async (req, res) => {
  try { res.json(await FormulaRule.findAll({ order: [['customer','ASC'],['transactionType','ASC']] })); }
  catch { res.status(500).json({ message: 'Unable to load formula rules.' }); }
});

router.post('/formulas', ...canManage, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.customer || !['standard','pithampur'].includes(body.transactionType || 'standard')) return res.status(400).json({ message: 'Customer and a supported transaction type are required.' });
    const values = {
      customer: String(body.customer).trim(),
      transactionType: body.transactionType || 'standard',
      billedAmountIncludesLrCharges: body.billedAmountIncludesLrCharges !== false,
      marginPercentBase: body.marginPercentBase === 'freight' ? 'freight' : 'billedAmount',
      marginMethod: body.marginMethod === 'freightMinusHire' ? 'freightMinusHire' : 'billedMinusHire',
      pithampurMarginPercent: Number.isFinite(Number(body.pithampurMarginPercent)) && Number(body.pithampurMarginPercent) >= 0 ? Number(body.pithampurMarginPercent) : 4,
      active: body.active !== false,
    };
    const [rule] = await FormulaRule.findOrCreate({ where: { customer: values.customer, transactionType: values.transactionType }, defaults: values });
    if (rule.changed()) await rule.update(values);
    else if (!rule.isNewRecord) await rule.update(values);
    res.status(200).json(rule);
  } catch { res.status(500).json({ message: 'Unable to save formula rule.' }); }
});

router.delete('/formulas/:id', ...canManage, async (req, res) => {
  try {
    const rule = await FormulaRule.findByPk(req.params.id);
    if (!rule) return res.status(404).json({ message: 'Formula rule not found.' });
    await rule.update({ active: false });
    res.json({ message: 'Formula rule disabled.' });
  } catch { res.status(500).json({ message: 'Unable to disable formula rule.' }); }
});

export default router;
