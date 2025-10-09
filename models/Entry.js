// Entry.js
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
  freightRate: DataTypes.FLOAT,
  invoiceNo: DataTypes.STRING,
  billNo: DataTypes.STRING,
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
