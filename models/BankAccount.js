import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

export default sequelize.define('BankAccount', {
  partyType: { type: DataTypes.STRING(10), allowNull: false },
  party: { type: DataTypes.STRING(160), allowNull: false },
  holderName: { type: DataTypes.STRING(160), allowNull: false },
  accountNumber: { type: DataTypes.STRING(18), allowNull: false },
  ifsc: { type: DataTypes.STRING(11), allowNull: false },
  bankName: DataTypes.STRING(160),
  branch: DataTypes.STRING(160),
  status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'unverified' },
  verificationReference: DataTypes.STRING(160),
  verifiedBy: DataTypes.INTEGER,
  verifiedAt: DataTypes.DATE,
  createdBy: DataTypes.INTEGER,
});
