import sequelize from "../config/db.js";
import Entry from "./Entry.js";
import User from "./User.js";
import MasterData from "./MasterData.js";
import FormulaRule from "./FormulaRule.js";
import PithampurEntry from "./PithampurEntry.js";
import WarehouseExpense from "./WarehouseExpense.js";
import LegacySheetArchive from "./LegacySheetArchive.js";

import AuditLog from "./AuditLog.js";
import LedgerVoucher from "./LedgerVoucher.js";
import BankAccount from "./BankAccount.js";
import Vehicle from "./Vehicle.js";
import Rate from "./Rate.js";
import { enableAudit } from "../services/audit.js";
import { enableCalculations } from "../services/calc.js";

enableCalculations(Entry);
enableAudit(Object.values(sequelize.models).filter((m) => m !== AuditLog));

User.hasMany(Entry, { foreignKey: "createdBy", as: "createdEntries" });
User.hasMany(Entry, { foreignKey: "updatedBy", as: "updatedEntries" });
Entry.belongsTo(User, { foreignKey: "createdBy", as: "creator" });
Entry.belongsTo(User, { foreignKey: "updatedBy", as: "updater" });

export { sequelize, Entry, User, MasterData, FormulaRule, PithampurEntry, WarehouseExpense, LegacySheetArchive, AuditLog, LedgerVoucher, BankAccount, Vehicle, Rate };
