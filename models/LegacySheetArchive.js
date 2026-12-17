import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const LegacySheetArchive = sequelize.define('LegacySheetArchive', {
  sheetName: { type: DataTypes.STRING(160), allowNull: false },
  sheetType: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'archive' },
  rowCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  content: { type: DataTypes.JSON, allowNull: false },
// A named index is added once. Column-level unique adds another copy on every alter sync.
}, { indexes: [{ name: 'legacy_sheet_name', unique: true, fields: ['sheetName'] }] });

export default LegacySheetArchive;
