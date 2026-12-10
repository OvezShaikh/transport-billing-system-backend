import express from 'express';
import { Op } from 'sequelize';
import Entry from '../models/Entry.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();

const isCmdApproved = (entry) => {
  const status = String(entry.approvalStatus || '').toLowerCase();
  const legacy = String(entry.approvalByCMD || '').trim().toLowerCase();
  return status === 'approved' || legacy === 'yes' || legacy === 'approved';
};

const toAmount = (value, fallback = 0) => {
  if (value === undefined || value === null || value === '') return fallback;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : NaN;
};

// Billing users can only view the billing register.
router.get('/', verifyToken, authorizeRoles('admin', 'billing'), async (req, res) => {
  try {
    const entries = await Entry.findAll({
      where: req.query.status
        ? { paymentStatus: { [Op.eq]: req.query.status } }
        : undefined,
      order: [['date', 'DESC'], ['id', 'DESC']],
    });
    res.json(entries);
  } catch (error) {
    res.status(500).json({ message: 'Unable to load billing records.' });
  }
});

// Transport team owns CMD approval. Billing cannot change this field.
router.patch('/:id/approval', verifyToken, authorizeRoles('admin', 'transport'), async (req, res) => {
  try {
    const status = String(req.body.status || '').trim();
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Approval status must be Pending, Approved, or Rejected.' });
    }

    const entry = await Entry.findByPk(req.params.id);
    if (!entry) return res.status(404).json({ message: 'Transport entry not found.' });

    await entry.update({
      approvalStatus: status,
      approvalByCMD: status === 'Approved' ? 'Yes' : status,
      approvalRemarks: req.body.remarks ?? entry.approvalRemarks,
      approvalBy: req.user.id,
      approvalAt: new Date(),
      updatedBy: req.user.id,
    });

    res.json({ message: 'CMD approval updated.', entry });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update CMD approval.' });
  }
});

// Billing can edit billing fields only after CMD approval.
router.patch('/:id', verifyToken, authorizeRoles('admin', 'billing'), async (req, res) => {
  try {
    const entry = await Entry.findByPk(req.params.id);
    if (!entry) return res.status(404).json({ message: 'Transport entry not found.' });
    if (!isCmdApproved(entry)) {
      return res.status(409).json({ message: 'CMD approval is required before billing can be finalized.' });
    }

    const lorryHire = toAmount(req.body.lorryHire, Number(entry.lorryHire || 0));
    const advance = toAmount(req.body.advance, Number(entry.advance || 0));
    const freight = toAmount(req.body.freight, Number(entry.freight ?? entry.freightRate ?? 0));
    const lrCharges = toAmount(req.body.lrCharges, Number(entry.lrCharges || 0));
    if ([lorryHire, advance, freight, lrCharges].some((value) => !Number.isFinite(value))) {
      return res.status(400).json({ message: 'Billing amounts must be valid numbers.' });
    }

    const invoiceAmount = toAmount(req.body.invoiceAmount, freight + lrCharges);
    if (!Number.isFinite(invoiceAmount)) {
      return res.status(400).json({ message: 'Billed amount must be a valid number.' });
    }

    const margin = invoiceAmount - lorryHire;
    const allowed = {
      lorryHire,
      advance,
      balance: lorryHire - advance,
      freight,
      lrCharges,
      invoiceAmount,
      margin,
      marginPercent: invoiceAmount === 0 ? 0 : (margin / invoiceAmount) * 100,
      updatedBy: req.user.id,
    };

    for (const field of ['billNo', 'pod', 'paymentStatus', 'paymentDate', 'billingRemarks']) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        allowed[field] = req.body[field];
      }
    }

    await entry.update(allowed);
    res.json({ message: 'Billing record updated.', entry });
  } catch (error) {
    res.status(500).json({ message: 'Unable to update billing record.' });
  }
});

export default router;
