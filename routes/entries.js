import express from 'express';
import Entry from '../models/Entry.js';
import User from '../models/User.js';
import { verifyToken } from '../middleware/auth.js';

const router = express.Router();

// Create entry
router.post('/', verifyToken, async (req, res) => {
  try {
    const { weight, freightRate } = req.body;
    if (!weight || !freightRate) {
      return res.status(400).json({ error: "Weight and Freight Rate are required." });
    }

    const totalFreight = weight * freightRate;
    const entry = await Entry.create({
      ...req.body,
      totalFreight,
      createdBy: req.user.id,
    });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update entry
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const { weight, freightRate } = req.body;

    const entry = await Entry.findByPk(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    const totalFreight = weight && freightRate ? weight * freightRate : entry.totalFreight;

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
router.get('/', async (req, res) => {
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

export default router;
