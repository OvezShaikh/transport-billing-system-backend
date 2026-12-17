import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

// Money actually received or paid. Trip charges are derived from Entry, never copied here.
export default sequelize.define('LedgerVoucher', {
  partyType: { type: DataTypes.STRING(10), allowNull: false },
  party: { type: DataTypes.STRING(160), allowNull: false },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  direction: { type: DataTypes.STRING(6), allowNull: false },
  amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
  reference: DataTypes.STRING(120),
  remarks: DataTypes.TEXT,
  entryId: DataTypes.INTEGER,
  createdBy: DataTypes.INTEGER,
}, { indexes: [{ fields: ['partyType', 'party', 'date'] }] });
