import express from "express";
import cors from "cors";
import dotenv from "dotenv";
// import sequelize from "./config/db.js";
import { sequelize } from "./models/index.js"; // ✅ import models + associations

// Load environment variables
dotenv.config();

// Initialize express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
import entryRoutes from "./routes/entries.js";
import userRoutes from "./routes/users.js";

app.use("/api/entries", entryRoutes);
app.use("/api/users", userRoutes);

// Test DB connection & start server
const PORT = process.env.PORT || 5000;

sequelize.authenticate()
  .then(() => {
    console.log("Database connected...");
    return sequelize.sync({ alter: true }); // Sync models to DB
  })
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("DB connection failed:", err);
  });
