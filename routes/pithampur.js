import express from 'express';
import PithampurEntry from '../models/PithampurEntry.js';
import FormulaRule from '../models/FormulaRule.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();
const roles = [verifyToken, authorizeRoles('admin','transport','billing')];
const n = value => value === '' || value == null ? 0 : Number(value);
const normalize = async (body, userId) => {
  const amount = n(body.amount);
  const customer = String(body.customer || '').trim() || '*';
  const rule = await FormulaRule.findOne({ where:{ customer, transactionType:'pithampur', active:true } }) ||
    await FormulaRule.findOne({ where:{ customer:'*', transactionType:'pithampur', active:true } });
  const marginPercent = body.marginPercent == null || body.marginPercent === '' ? Number(rule?.pithampurMarginPercent ?? 4) : n(body.marginPercent);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(marginPercent) || marginPercent < 0) throw new Error('Amount and margin percentage must be valid non-negative numbers.');
  const unostarMargin = amount * marginPercent / 100;
  return { customer:customer==='*'?null:customer, unostarLrNumbers: body.unostarLrNumbers || null, vtLogisticsLrNo: body.vtLogisticsLrNo || null, date: body.date || null, vehicleNo: body.vehicleNo || null, vehicleType: body.vehicleType || null, billNo: body.billNo || null, billDate: body.billDate || null, origin: body.origin || 'Pithampur', destination: body.destination || null, transporterName: body.transporterName || null, amount, marginPercent, unostarMargin, totalBilling: amount + unostarMargin, remarks: body.remarks || null, createdBy: userId };
};
router.get('/', ...roles, async (_req,res) => { try { res.json(await PithampurEntry.findAll({ order:[['date','DESC'],['id','DESC']] })); } catch { res.status(500).json({message:'Unable to load Pithampur register.'}); } });
router.post('/', verifyToken, authorizeRoles('admin','transport','billing'), async (req,res) => { try { const row=await PithampurEntry.create(await normalize(req.body,req.user.id)); res.status(201).json(row); } catch(e) { res.status(400).json({message:e.message || 'Unable to create Pithampur entry.'}); } });
router.put('/:id', verifyToken, authorizeRoles('admin','transport','billing'), async (req,res) => { try { const row=await PithampurEntry.findByPk(req.params.id); if(!row)return res.status(404).json({message:'Entry not found.'}); await row.update(await normalize(req.body,req.user.id)); res.json(row); } catch(e) { res.status(400).json({message:e.message || 'Unable to update Pithampur entry.'}); } });
export default router;
