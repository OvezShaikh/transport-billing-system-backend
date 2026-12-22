import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const InvoiceEntry = sequelize.define('InvoiceEntry', {
  invoiceId: { type: DataTypes.INTEGER, allowNull: false },
  entryId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
}, { indexes: [{ unique: true, fields: ['entryId'] }, { fields: ['invoiceId'] }] });

export default InvoiceEntry;
