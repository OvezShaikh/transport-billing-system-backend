import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const LegacySheetArchive = sequelize.define('LegacySheetArchive', {
  sheetName: { type: DataTypes.STRING(160), allowNull: false, unique: true },
  sheetType: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'archive' },
  rowCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  content: { type: DataTypes.JSON, allowNull: false },
});

export default LegacySheetArchive;
