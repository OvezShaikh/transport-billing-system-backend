import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Entry = sequelize.define('Entry', {
  date: DataTypes.DATE,
  lrNo: DataTypes.STRING,
  vehicleNo: DataTypes.STRING,
  transporterName: DataTypes.STRING,
  origin: DataTypes.STRING,
  destination: DataTypes.STRING,
  weight: DataTypes.FLOAT,
  freightRate: DataTypes.FLOAT,
  totalFreight: DataTypes.FLOAT,
  invoiceNo: DataTypes.STRING,
  invoiceAmount: DataTypes.FLOAT,
  gst: DataTypes.FLOAT,
  paymentStatus: DataTypes.ENUM('Paid', 'Unpaid'),
  paymentDate: DataTypes.DATE,
  remarks: DataTypes.TEXT,
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Users',
      key: 'id'
    }
  },
  updatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Users',
      key: 'id'
    }
  },
});

User.hasMany(Entry, { foreignKey: 'createdBy' });
User.hasMany(Entry, { foreignKey: 'updatedBy' });
Entry.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
Entry.belongsTo(User, { foreignKey: 'updatedBy', as: 'updater' });

export default Entry;
