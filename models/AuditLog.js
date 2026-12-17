import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

export default sequelize.define('AuditLog', {
  model: { type: DataTypes.STRING(60), allowNull: false },
  recordId: DataTypes.INTEGER,
  action: { type: DataTypes.STRING(10), allowNull: false },
  changes: { type: DataTypes.JSON, allowNull: false },
  userId: DataTypes.INTEGER,
  source: DataTypes.STRING(200),
}, { updatedAt: false, indexes: [{ fields: ['model', 'recordId'] }, { fields: ['createdAt'] }] });
