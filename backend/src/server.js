// import "./env.js";
import express from "express";
import cors from "cors";
import syncRoutes from "./sync.routes.js";

const app = express();

// Behind a proxy (Railway, Render, nginx…) req.ip would be the proxy's address,
// so sign-in limits would apply to everyone at once. Trust one proxy hop on
// Railway, or set TRUST_PROXY (a hop count, or a value Express accepts).
const trustProxy = process.env.TRUST_PROXY ?? (process.env.RAILWAY_ENVIRONMENT ? "1" : undefined);
if (trustProxy !== undefined) {
  app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
}

const PORT = process.env.PORT || 5000;
const APP_URL = process.env.APP_URL;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://127.0.0.1:5500";

// Middleware
app.use(express.json({ limit: "100kb" }));

app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type", "x-session-id"],
  })
);

// Health Check
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "API Live",
  });
});

// Routes
app.use("/api", syncRoutes);

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global Error Handler
// Mistakes in the request (bad JSON, too large, failed validation) get a 4xx
// with a readable message; only real server faults are logged and get a 500.
const clientErrorMessage = (err, status) => {
  if (err.type === "entity.parse.failed") return "Request body isn't valid JSON.";
  if (status === 413) return "Request is too large.";
  return err.expose && err.message ? err.message : "Bad request.";
};

app.use((err, _req, res, _next) => {
  const status = Number(err.status ?? err.statusCode);
  if (status >= 400 && status < 500) {
    const message = clientErrorMessage(err, status);
    return res.status(status).json({ success: false, error: message, message });
  }

  console.error(err);
  res.status(500).json({
    success: false,
    error: "Internal server error",
    message: "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log(
    `🚀 Calculator Backend listening on ${APP_URL || `http://localhost:${PORT}`}`
  );
});