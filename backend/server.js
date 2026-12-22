// backend/server.js
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

dotenv.config();

// Import Routes
const authRoutes = require("./routes/auth");
const petitionRoutes = require("./routes/petitions");
const issueRoutes = require("./routes/issues");
const pollRoutes = require("./routes/polls");

// ✅ MILESTONE 4 ROUTES
const governanceRoutes = require("./routes/governance");
const reportRoutes = require("./routes/reports");

const app = express();
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Allow localhost on common dev ports
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true);
    }
    
    // Allow the configured origin
    if (origin === CLIENT_ORIGIN) {
      return callback(null, true);
    }
    
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

// Middleware (ORDER MATTERS)
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(cookieParser());

app.use(
  cors(corsOptions)
);
app.use("/api/auth", authLimiter);

app.get("/api/health", (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  return res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? "ok" : "starting",
    database: databaseReady ? "connected" : "disconnected",
  });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/petitions", petitionRoutes);
app.use("/api/issues", issueRoutes);
app.use("/api/polls", pollRoutes);

// ✅ Milestone 4
app.use("/api/governance", governanceRoutes);
app.use("/api/reports", reportRoutes);

const PORT = process.env.PORT || 5000;

async function startServer() {
  const missing = ["MONGO_URI", "JWT_SECRET"].filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB Connected");
  return app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  });
}

app.startServer = startServer;
module.exports = app;
