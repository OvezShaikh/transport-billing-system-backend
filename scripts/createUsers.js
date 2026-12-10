import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import sequelize from '../config/db.js';
import User from '../models/User.js';

dotenv.config();

const users = [
  {
    username: 'Admin',
    password: 'admin@123',
    role: 'admin',
  },
  {
    username: 'Admin123',
    password: 'Admin@786',
    role: 'admin',
  },
  {
    username: 'Billing',
    password: 'Billing@2017',
    role: 'billing',
  },
  {
    username: 'Transport',
    password: 'Unostar@2017',
    role: 'transport',
  },
];

async function createUsers() {
  try {
    await sequelize.authenticate();

    console.log('TBS database connected.');

    for (const userData of users) {
      const existingUser = await User.findOne({
        where: { username: userData.username },
      });

      if (existingUser) {
        console.log(`Already exists: ${userData.username}`);
        continue;
      }

      const hashedPassword = await bcrypt.hash(
        userData.password,
        12
      );

      await User.create({
        username: userData.username,
        password: hashedPassword,
        role: userData.role,
      });

      console.log(`Created: ${userData.username} (${userData.role})`);
    }

    console.log('TBS user setup completed.');
  } catch (error) {
    console.error('User creation failed:', error.message);
  } finally {
    await sequelize.close();
  }
}

createUsers();