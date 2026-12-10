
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

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use(adminJs.options.rootPath, adminRouter);
app.use("/api/entries", entryRoutes);
app.use("/api/users", userRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/vehicles', vehicleBulkRoutes);
app.use('/api/rates', rateRoutes);
app.use('/api/billing', billingRoutes);

app.get("/", (req, res) => {
  res.send("Transport Billing API is running.");
});

const PORT = process.env.PORT || 5000;

sequelize.authenticate()
  .then(() => {
    console.log("Database connected");
    // Existing deployments currently rely on sync to add model columns.
    // Replace this with versioned migrations before production deployment.
    return sequelize.sync({ alter: true });
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database connection failed:", error.message);
    process.exitCode = 1;
  });
