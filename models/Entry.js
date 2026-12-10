import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Entry = sequelize.define('Entry', {
  lrNo: DataTypes.STRING,
  month: DataTypes.STRING,
  date: DataTypes.DATEONLY,
  plant: DataTypes.STRING,
  vehicleNo: DataTypes.STRING,
  vehicleType: DataTypes.STRING,
  origin: DataTypes.STRING,
  destination: DataTypes.STRING,
  driverNo: DataTypes.STRING,
  broker: DataTypes.STRING,
  lorryHire: DataTypes.DECIMAL(12, 2),
  advance: DataTypes.DECIMAL(12, 2),
  approvalByCMD: DataTypes.STRING,
  approvalStatus: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Pending',
  },
  approvalRemarks: DataTypes.TEXT,
  approvalBy: DataTypes.INTEGER,
  approvalAt: DataTypes.DATE,
  balance: DataTypes.DECIMAL(12, 2),
  freight: DataTypes.DECIMAL(12, 2),
  freightRate: DataTypes.DECIMAL(12, 2),
  lrCharges: DataTypes.DECIMAL(12, 2),
  invoiceAmount: DataTypes.DECIMAL(12, 2),
  margin: DataTypes.DECIMAL(12, 2),
  marginPercent: DataTypes.DECIMAL(8, 4),
  invoiceNo: DataTypes.STRING,
  billNo: DataTypes.STRING,
  pod: DataTypes.STRING,
  paymentStatus: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Pending',
  },
  paymentDate: DataTypes.DATEONLY,
  billingRemarks: DataTypes.TEXT,
  remarks: DataTypes.TEXT,
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  updatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
});

export default Entry;
