import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const FormulaRule = sequelize.define('FormulaRule', {
  customer: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '*' },
  transactionType: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'standard' },
  billedAmountIncludesLrCharges: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  marginPercentBase: { type: DataTypes.ENUM('billedAmount', 'freight'), allowNull: false, defaultValue: 'billedAmount' },
  marginMethod: { type: DataTypes.ENUM('billedMinusHire', 'freightMinusHire'), allowNull: false, defaultValue: 'billedMinusHire' },
  pithampurMarginPercent: { type: DataTypes.DECIMAL(7,3), allowNull: false, defaultValue: 4 },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
});
export default FormulaRule;
