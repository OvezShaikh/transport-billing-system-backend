import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const PithampurEntry = sequelize.define('PithampurEntry', {
  customer: DataTypes.STRING(160),
  unostarLrNumbers: DataTypes.STRING(160),
  vtLogisticsLrNo: DataTypes.STRING(100),
  date: DataTypes.DATEONLY,
  vehicleNo: DataTypes.STRING(50),
  vehicleType: DataTypes.STRING(80),
  billNo: DataTypes.STRING(100),
  billDate: DataTypes.DATEONLY,
  origin: DataTypes.STRING(160),
  destination: DataTypes.STRING(160),
  transporterName: DataTypes.STRING(160),
  amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
  marginPercent: { type: DataTypes.DECIMAL(7, 3), allowNull: false, defaultValue: 4 },
  unostarMargin: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
  totalBilling: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
  legacySheet: DataTypes.STRING(160),
  legacyRow: DataTypes.INTEGER,
  remarks: DataTypes.TEXT,
  createdBy: DataTypes.INTEGER,
}, { indexes: [{ fields: ['date'] }, { fields: ['billNo'] }, { fields: ['customer'] }] });
export default PithampurEntry;
