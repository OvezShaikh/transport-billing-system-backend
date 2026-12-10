import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const WarehouseExpense = sequelize.define('WarehouseExpense', {
  project: { type: DataTypes.STRING(160), allowNull: false },
  customer: DataTypes.STRING(160),
  location: DataTypes.STRING(160),
  expenseMonth: { type: DataTypes.STRING(7), allowNull: false },
  category: { type: DataTypes.STRING(100), allowNull: false },
  amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
  remarks: DataTypes.TEXT,
  legacySheet: DataTypes.STRING(160),
  createdBy: DataTypes.INTEGER,
}, { indexes: [{ fields: ['expenseMonth', 'project'] }] });

export default WarehouseExpense;
