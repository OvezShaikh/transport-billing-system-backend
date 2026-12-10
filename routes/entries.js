import express from 'express';
import Entry from '../models/Entry.js';
import User from '../models/User.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router = express.Router();

// Create entry
router.post('/', verifyToken, authorizeRoles('admin', 'transport'), async (req, res) => {
  try {
    const { freightRate } = req.body;
    if (!freightRate) {
      return res.status(400).json({ error: "Freight Rate is required." });
    }

    const entry = await Entry.create({
      ...req.body,
      totalFreight: freightRate, // Set directly
      createdBy: req.user.id,
    });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update entry
router.put('/:id', verifyToken, authorizeRoles('admin', 'transport'), async (req, res) => {
  try {
    const entry = await Entry.findByPk(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    const totalFreight = req.body.freightRate ?? entry.totalFreight;

    await entry.update({
      ...req.body,
      totalFreight,
      updatedBy: req.user.id,
    });

    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all entries with creator and updater info
router.get('/', verifyToken, async (req, res) => {
  try {
    const entries = await Entry.findAll({
      include: [
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'username', 'role'],
        },
        {
          model: User,
          as: 'updater',
          attributes: ['id', 'username', 'role'],
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ✅ GET a single entry by ID
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const entry = await Entry.findByPk(req.params.id);
    if (!entry) return res.status(404).json({ message: 'Entry not found' });
    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
