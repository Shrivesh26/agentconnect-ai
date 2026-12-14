import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { connectDB } from "./config/db.js";
import api from "./routes/api.js";

const app = express();
app.use(helmet());
const allowedOrigins = [
  "https://agentconnect-theta.vercel.app",
  "http://localhost:5173"
];

app.use(cors({
  origin: allowedOrigins,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204
}));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.get("/health", (req, res) => res.json({ status: "ok", service: "agentconnect-api" }));
app.use("/api/v1", api);
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === "ZodError") return res.status(400).json({ error: "Validation failed", details: err.errors });
  if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: "Duplicate record" });
  res.status(500).json({ error: "Internal server error" });
});
const port = process.env.PORT || 5000;
connectDB().then(() => app.listen(port, () => console.log(`API listening on ${port}`))).catch(err => { console.error(err); process.exit(1); });