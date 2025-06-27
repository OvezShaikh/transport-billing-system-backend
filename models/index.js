// server/models/index.js
import sequelize from "../config/db.js";
import Entry from "./Entry.js";
import User from "./User.js";

// Define associations
User.hasMany(Entry, { foreignKey: "createdBy", as: "createdEntries" });
User.hasMany(Entry, { foreignKey: "updatedBy", as: "updatedEntries" });

Entry.belongsTo(User, { foreignKey: "createdBy", as: "creator" });
Entry.belongsTo(User, { foreignKey: "updatedBy", as: "updater" });

export { sequelize, Entry, User };
