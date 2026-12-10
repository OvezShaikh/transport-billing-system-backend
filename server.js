
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { sequelize } from "./models/index.js";

import { adminJs, adminRouter } from "./admin.js";

import entryRoutes from "./routes/entries.js";
import userRoutes from "./routes/users.js";
import vehicleRoutes from "./routes/vehicle.js";
import vehicleBulkRoutes from "./routes/vehicleBulk.js";
import rateRoutes from "./routes/rateRoutes.js";

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Diagnostic route
app.get("/admin-check", (req, res) => {
  res.send("Admin diagnostic route works");
});

// AdminJS
app.use(adminJs.options.rootPath, adminRouter);

// API routes
app.use("/api/entries", entryRoutes);
app.use("/api/users", userRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/vehicles", vehicleBulkRoutes);
app.use("/api/rates", rateRoutes);

// Default route
app.get("/", (req, res) => {
  res.send("Transport Billing API is running...");
});

// Database and server startup
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("Database connected successfully.");

    await sequelize.sync();

    console.log("TBS database tables synchronized.");

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(
        `AdminJS available at http://localhost:${PORT}${adminJs.options.rootPath}`
      );
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
