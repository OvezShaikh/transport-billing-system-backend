import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const MasterData = sequelize.define('MasterData', {
  category: { type: DataTypes.STRING(40), allowNull: false },
  name: { type: DataTypes.STRING(160), allowNull: false },
  classification: { type: DataTypes.STRING(50), allowNull: true },
  aliases: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  metadata: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { indexes: [{ unique: true, fields: ['category', 'name'] }] });

export default MasterData;
