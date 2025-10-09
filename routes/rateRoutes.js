import express from 'express';
import Rate from '../models/Rate.js';
import {verifyToken} from '../middleware/auth.js';

const router = express.Router();

// Get all rates
router.get('/', verifyToken, async (req, res) => {
  try {
    const rates = await Rate.findAll();
    res.json(rates);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch rates' });
  }
});

// Find rate by plant + origin + destination + vehicleType
router.get('/find', verifyToken, async (req, res) => {
  const { plant, origin, destination, vehicleType, vehicleNo } = req.query;

  if (!plant || !origin || !destination || !vehicleType)
    return res.status(400).json({ message: 'Missing required fields' });

  try {
    let rate;

    if (vehicleNo) {
      // Try to find a vehicle-specific rate first
      rate = await Rate.findOne({
        where: { plant, origin, destination, vehicleType, vehicleNo },
      });
    }

    // If vehicle-specific rate not found, fallback to general rate
    if (!rate) {
      rate = await Rate.findOne({
        where: { plant, origin, destination, vehicleType },
      });
    }

    if (!rate || rate.rate === null) {
      return res.status(404).json({ message: 'Rate not found' });
    }

    res.json(rate);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch rate' });
  }
});


// Create or update rate
router.post('/', verifyToken, async (req, res) => {
  const { plant, origin, destination, vehicleType, vehicleNo, rate: rateValue } = req.body;

  if (!plant || !origin || !destination || !vehicleType || rateValue == null) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  try {
    let rate = await Rate.findOne({ where: { plant, origin, destination, vehicleType, vehicleNo } });

    if (rate) {
      rate.rate = parseFloat(rateValue);
      await rate.save();
    } else {
      rate = await Rate.create({
        plant,
        origin,
        destination,
        vehicleType,
        vehicleNo,
        rate: parseFloat(rateValue),
      });
    }

    res.json(rate);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to save rate' });
  }
});

export default router;
