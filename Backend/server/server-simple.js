require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();

// Basic CORS setup
app.use(cors({
  origin: ["http://localhost:3000", "http://localhost:3001"],
  credentials: true
}));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "BokaRent Simple Server är igång!",
    version: "1.0.0",
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Test API endpoint
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "API fungerar!",
    data: {
      timestamp: new Date().toISOString(),
      nodeEnv: process.env.NODE_ENV,
      apiBaseUrl: process.env.REACT_APP_API_BASE_URL
    }
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error("Error:", err);
  res.status(500).json({
    success: false,
    error: "Internal server error",
    message: err.message
  });
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
    path: req.originalUrl
  });
});

const PORT = process.env.PORT || 3001;
const server = app.listen(PORT, () => {
  console.log(`🚀 Simple BokaRent Server körs på port ${PORT}`);
  console.log(`📅 Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`🌐 URL: http://localhost:${PORT}`);
});

module.exports = app;