import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Invoice = sequelize.define('Invoice', {
  invoiceNo: { type: DataTypes.STRING(100), allowNull: true },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'Draft' },
  billFormat: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'standard' },
  customer: { type: DataTypes.STRING(160), allowNull: false },
  invoiceDate: { type: DataTypes.DATEONLY, allowNull: false },
  dueDate: DataTypes.DATEONLY,
  periodFrom: DataTypes.DATEONLY,
  periodTo: DataTypes.DATEONLY,
  placeOfSupply: DataTypes.STRING(160),
  customerGstin: DataTypes.STRING(20),
  customerAddress: DataTypes.TEXT,
  shipTo: DataTypes.TEXT,
  supplierName: { type: DataTypes.STRING(160), allowNull: false, defaultValue: 'UNOSTAR VALUE CHAIN' },
  supplierGstin: DataTypes.STRING(20),
  supplierAddress: DataTypes.TEXT,
  supplierPan: DataTypes.STRING(20),
  bankDetails: DataTypes.TEXT,
  hsnSac: { type: DataTypes.STRING(20), allowNull: false, defaultValue: '996511' },
  taxMode: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'CGST_SGST' },
  taxRate: { type: DataTypes.DECIMAL(7,3), allowNull: false, defaultValue: 18 },
  lineItems: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  sourceEntryIds: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  taxableValue: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
  taxableOverride: DataTypes.DECIMAL(14,2),
  cgstAmount: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
  sgstAmount: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
  igstAmount: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
  totalAmount: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
  amountInWords: DataTypes.TEXT,
  remarks: DataTypes.TEXT,
  createdBy: { type: DataTypes.INTEGER, allowNull: false },
  finalizedAt: DataTypes.DATE,
}, { indexes: [{ fields: ['customer','invoiceDate'] }, { fields: ['status','invoiceDate'] }] });

export default Invoice;
