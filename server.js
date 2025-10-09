import express from "express";
import path from 'path';
import cors from "cors";
import dotenv from "dotenv";
import { sequelize } from "./models/index.js"; // Sequelize with models + associations
import { adminJs, adminRouter } from './admin.js';
import entryRoutes from "./routes/entries.js";
import userRoutes from "./routes/users.js";
import vehicleRoutes from './routes/vehicle.js';
import vehicleBulkRoutes from './routes/vehicleBulk.js';
import rateRoutes from './routes/rateRoutes.js';

// Load .env variables
dotenv.config();

// Initialize app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Mount AdminJS at /admin
app.use(adminJs.options.rootPath, adminRouter);

// Mount API routes
app.use("/api/entries", entryRoutes);
app.use("/api/users", userRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/vehicles', vehicleBulkRoutes);
app.use('/api/rates', rateRoutes);

// Default route (optional)
app.get("/", (req, res) => {
  res.send("🚚 Transport Billing API is running...");
});

// Connect to DB and start server
const PORT = process.env.PORT || 5000;

sequelize.authenticate()
  .then(() => {
    console.log("✅ Database connected");
    return sequelize.sync({ alter: true }); // Keep in dev only
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`🛠️ AdminJS at http://localhost:${PORT}${adminJs.options.rootPath}`);
    });
  })
  .catch((err) => {
    console.error("❌ Database connection failed:", err);
  });
