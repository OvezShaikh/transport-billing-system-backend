// models/Rate.js
import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Rate = sequelize.define('Rate', {
  plant: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  origin: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  destination: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  vehicleNo: {
  type: DataTypes.STRING,
  allowNull: true, // or false if required
},
  vehicleType: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  rate: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
});

export default Rate;
