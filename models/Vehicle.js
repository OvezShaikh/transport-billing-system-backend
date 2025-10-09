import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Vehicle = sequelize.define('Vehicle', {
  vehicleNo: { type: DataTypes.STRING, allowNull: false }, // VEH NO
  plant: { type: DataTypes.STRING, allowNull: true },      // PLANT
  chassisNo: { type: DataTypes.STRING, allowNull: true },  // CHASSIS NO.
  vehicleModel: { type: DataTypes.STRING, allowNull: true }, // Vehicle Model
  vehicleType: { type: DataTypes.STRING, allowNull: false }, // Vehicle Type
  dateOfRegistration: { type: DataTypes.DATEONLY, allowNull: true }, // Date of Registration
  fuelType: { type: DataTypes.STRING, allowNull: true }, // FUEL TYPE
  age: { type: DataTypes.INTEGER, allowNull: true }, // AGE
  fitnessExp: { type: DataTypes.DATEONLY, allowNull: true }, // FITNESS EXP
  insuranceExp: { type: DataTypes.DATEONLY, allowNull: true }, // INSURANCE EXP
  insurer: { type: DataTypes.STRING, allowNull: true }, // INSURER
  roadTaxExp: { type: DataTypes.DATEONLY, allowNull: true }, // ROAD TAX EXP
  pucExp: { type: DataTypes.DATEONLY, allowNull: true }, // PUC EXP
  spExp: { type: DataTypes.DATEONLY, allowNull: true }, // SP EXP
  npExp: { type: DataTypes.DATEONLY, allowNull: true }, // NP EXP
  remark: { type: DataTypes.STRING, allowNull: true } // REMARK
});

export default Vehicle;
