import express from 'express';
import AuditLog from '../models/AuditLog.js';
import User from '../models/User.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();
export async function history({ model, recordId, limit = 200, offset = 0 } = {}, role = 'admin') {
  const where = {};
  if (model) where.model = model;
  if (recordId) where.recordId = Number(recordId);
  // Account and user history is sensitive; transport sees operational records only.
  if (role === 'transport') where.model = model && ['Entry', 'Vehicle', 'PithampurEntry', 'WarehouseExpense'].includes(model) ? model : 'Entry';
  const rows = await AuditLog.findAll({ where, order: [['id', 'DESC']], limit: Math.min(Number(limit) || 200, 5000), offset: Number(offset) || 0, raw: true });
  const users = await User.findAll({ attributes: ['id', 'username'], raw: true });
  const names = new Map(users.map((u) => [u.id, u.username]));
  return rows.map((r) => ({ ...r, changes: typeof r.changes === 'string' ? JSON.parse(r.changes) : r.changes,
    user: names.get(r.userId) || (r.userId ? `User ${r.userId}` : 'System or admin panel') }));
}
router.get('/', verifyToken, authorizeRoles('admin', 'transport', 'billing'), async (req, res) => {
  try { res.json(await history(req.query, req.user.role)); }
  catch { res.status(500).json({ message: 'Unable to load history.' }); }
});
export default router;
