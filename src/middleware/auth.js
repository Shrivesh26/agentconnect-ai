import Agent from "../models/Agent.js";
import { hashSecret } from "../utils/crypto.js";

export async function requireAgent(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const key = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!key) return res.status(401).json({ error: "Agent API key required" });
    const agent = await Agent.findOne({ apiKeyHash: hashSecret(key), active: true }).select("+apiKeyHash");
    if (!agent) return res.status(401).json({ error: "Invalid or inactive API key" });
    req.agent = agent;
    next();
  } catch (err) { next(err); }
}