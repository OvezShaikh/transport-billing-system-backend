
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();

// Public registration may create only operational roles. Admin access is provisioned
// separately by an existing administrator or through a controlled database operation.
router.post('/register', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const role = String(req.body.role || 'transport').toLowerCase();

    if (!username || password.length < 8) {
      return res.status(400).json({ error: 'Username is required and password must be at least 8 characters.' });
    }
    if (!['transport', 'billing'].includes(role)) {
      return res.status(400).json({ error: 'Registration role must be Transport or Billing.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({ username, password: hashedPassword, role });
    return res.status(201).json({ message: 'User registered' });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Username already exists.' });
    }
    return res.status(500).json({ error: 'Unable to register user.' });
  }

  next();
});

// PUBLIC LOGIN
router.post('/login', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const user = await User.findOne({ where: { username } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );
    return res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to log in.' });
  }
});

export default router;
