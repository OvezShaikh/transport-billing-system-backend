import express from 'express';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';
import { callUlip, fastagCrossings, ulipConfigured } from '../services/ulip.js';

const router = express.Router();
router.use(verifyToken, authorizeRoles('admin', 'transport', 'billing'));

const lookup = (pattern, run) => async (req, res) => {
  const value = String(req.params.value).replace(/[\s-]/g, '').toUpperCase();
  if (!pattern.test(value)) return res.status(400).json({ message: 'That number is not in a valid format.' });
  try { res.json(await run(value)); }
  catch (e) { res.status(e.status || 500).json({ message: e.status ? e.message : 'Lookup failed.' }); }
};
const VEHICLE = /^[A-Z0-9]{5,11}$/;

router.get('/status', (_req, res) => res.json({ ulip: ulipConfigured() }));
router.get('/vehicle/:value', lookup(VEHICLE, async (v) => ({ vehicleNo: v, record: await callUlip('VAHAN/04', { vehiclenumber: v }) })));
router.get('/fastag/:value', lookup(VEHICLE, async (v) => {
  const crossings = fastagCrossings(await callUlip('FASTAG/01', { vehiclenumber: v }));
  return { vehicleNo: v, lastSeen: crossings[0] || null, crossings };
}));
router.get('/ewaybill/:value', lookup(/^\d{12}$/, async (v) => ({ ewbNo: v, record: await callUlip('EWAYBILL/01', { ewbNo: v }) })));
export default router;
