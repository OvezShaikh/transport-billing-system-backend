import Entry from '../models/Entry.js';
import User from '../models/User.js';

// Create Entry
export const createEntry = async (req, res) => {
  try {
    const userId = req.user.id; // assuming JWT middleware attaches user
    const entry = await Entry.create({
      ...req.body,
      createdBy: userId,
    });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ message: 'Error creating entry', error: err.message });
  }
};

// Update Entry
export const updateEntry = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const entry = await Entry.findByPk(id);
    if (!entry) return res.status(404).json({ message: 'Entry not found' });

    await entry.update({
      ...req.body,
      updatedBy: userId,
    });

    res.json(entry);
  } catch (err) {
    res.status(500).json({ message: 'Error updating entry', error: err.message });
  }
};

// Get Entries with creator & updater usernames
export const getEntries = async (req, res) => {
  try {
    const entries = await Entry.findAll({
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username'] },
        { model: User, as: 'updater', attributes: ['id', 'username'] },
      ],
    });
    res.json(entries);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching entries', error: err.message });
  }
};
