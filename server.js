import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { sequelize } from "./models/index.js";
import { adminJs, adminRouter } from './admin.js';
import entryRoutes from "./routes/entries.js";
import userRoutes from "./routes/users.js";
import vehicleRoutes from './routes/vehicle.js';
import vehicleBulkRoutes from './routes/vehicleBulk.js';
import rateRoutes from './routes/rateRoutes.js';
import billingRoutes from './routes/billing.js';
import setupRoutes from './routes/setup.js';
import pithampurRoutes from './routes/pithampur.js';
import warehouseRoutes from './routes/warehouse.js';
import reportRoutes from './routes/reports.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(adminJs.options.rootPath, adminRouter);
app.use("/api/entries", entryRoutes);
app.use("/api/users", userRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/vehicles', vehicleBulkRoutes);
app.use('/api/rates', rateRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/setup', setupRoutes);
app.use('/api/pithampur', pithampurRoutes);
app.use('/api/warehouse-expenses', warehouseRoutes);
app.use('/api/reports', reportRoutes);
app.get("/", (_req, res) => res.send("Transport Billing API is running."));
const PORT = process.env.PORT || 5000;
sequelize.authenticate()
  .then(() => {
    console.log("Database connected");
    // New tables and columns are added by sync; use versioned migrations before production.
    return sequelize.sync({ alter: true });
  })
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    process.exitCode = 1;
  });
