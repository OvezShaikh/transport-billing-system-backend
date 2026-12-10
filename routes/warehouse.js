import express from 'express';
import WarehouseExpense from '../models/WarehouseExpense.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();
router.get('/', verifyToken, authorizeRoles('admin','transport','billing'), async (req,res) => {
  try {
    const where = {};
    if (req.query.month) where.expenseMonth = req.query.month;
    res.json(await WarehouseExpense.findAll({ where, order:[['expenseMonth','DESC'],['project','ASC']] }));
  } catch { res.status(500).json({message:'Unable to load warehouse expenses.'}); }
});
router.post('/', verifyToken, authorizeRoles('admin','transport'), async (req,res) => {
  try {
    const { project, customer, location, expenseMonth, category, amount, remarks } = req.body || {};
    const value = Number(amount);
    if (!project || !/^\d{4}-\d{2}$/.test(expenseMonth || '') || !category || !Number.isFinite(value) || value < 0) return res.status(400).json({message:'Project, YYYY-MM month, category and a valid amount are required.'});
    const row = await WarehouseExpense.create({ project, customer: customer || null, location: location || null, expenseMonth, category, amount:value, remarks:remarks || null, createdBy:req.user.id });
    res.status(201).json(row);
  } catch { res.status(500).json({message:'Unable to save warehouse expense.'}); }
});
router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req,res) => {
  try { const row=await WarehouseExpense.findByPk(req.params.id); if(!row)return res.status(404).json({message:'Expense not found.'}); await row.destroy(); res.json({message:'Expense deleted.'}); }
  catch { res.status(500).json({message:'Unable to delete expense.'}); }
});
export default router;
