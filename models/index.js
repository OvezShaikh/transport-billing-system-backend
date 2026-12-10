import sequelize from "../config/db.js";
import Entry from "./Entry.js";
import User from "./User.js";
import MasterData from "./MasterData.js";
import FormulaRule from "./FormulaRule.js";
import PithampurEntry from "./PithampurEntry.js";
import WarehouseExpense from "./WarehouseExpense.js";
import LegacySheetArchive from "./LegacySheetArchive.js";

User.hasMany(Entry, { foreignKey: "createdBy", as: "createdEntries" });
User.hasMany(Entry, { foreignKey: "updatedBy", as: "updatedEntries" });
Entry.belongsTo(User, { foreignKey: "createdBy", as: "creator" });
Entry.belongsTo(User, { foreignKey: "updatedBy", as: "updater" });

export { sequelize, Entry, User, MasterData, FormulaRule, PithampurEntry, WarehouseExpense, LegacySheetArchive };
