import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Entry = sequelize.define('Entry', {
  lrNo: DataTypes.STRING,
  month: DataTypes.STRING,
  date: DataTypes.DATEONLY,
  vehicleNo: DataTypes.STRING,
  vehicleType: DataTypes.STRING,
  origin: DataTypes.STRING,
  destination: DataTypes.STRING,
  driverNo: DataTypes.STRING,
  broker: DataTypes.STRING,
  lorryHire: DataTypes.FLOAT,
  advance: DataTypes.FLOAT,
  approvalByCMD: DataTypes.STRING,
  balance: DataTypes.FLOAT,
  freightRate: DataTypes.FLOAT,
  lrCharges: DataTypes.FLOAT,
  invoiceAmount: DataTypes.FLOAT,
  margin: DataTypes.FLOAT,
  marginPercent: DataTypes.FLOAT,
  pod: DataTypes.STRING,
  billNo: DataTypes.STRING,
  remarks: DataTypes.TEXT,
  paymentStatus: DataTypes.ENUM('Paid', 'Unpaid'),
  paymentDate: DataTypes.DATEONLY,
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
