import crypto from "node:crypto";
import { z } from "zod";
import Agent from "../models/Agent.js";
import { makeSecret, hashSecret } from "../utils/crypto.js";
import { embedText } from "../services/embeddings.js";

const registerSchema = z.object({
  companyName: z.string().min(2).max(120),
  industry: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
  interestManifesto: z.string().min(10).max(2000),
  interests: z.array(z.string().max(80)).max(30).optional(),
  blockedIndustries: z.array(z.string().max(80)).optional(),
  webhookUrl: z.string().url().optional().or(z.literal(""))
});

export async function registerAgent(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    if (data.webhookUrl && !["https:", "http:"].includes(new URL(data.webhookUrl).protocol)) return res.status(400).json({ error: "Webhook must use HTTP(S)" });
    const apiKey = "ac_" + makeSecret(32);
    const webhookSecret = makeSecret(32);
    const embedding = await embedText(data.interestManifesto);
    const agent = await Agent.create({ ...data, apiKeyHash: hashSecret(apiKey), webhookSecret, embedding });
    res.status(201).json({ message: "Agent registered. Save the API key; it will not be shown again.", agent: publicAgent(agent), apiKey, webhookSecret });
  } catch (err) { next(err); }
}
export const publicAgent = a => ({
  id: a._id, companyName: a.companyName, industry: a.industry, description: a.description,
  interestManifesto: a.interestManifesto, interests: a.interests, webhookUrl: a.webhookUrl,
  trustScore: a.trustScore, active: a.active, createdAt: a.createdAt
});
export async function listAgents(req, res, next) {
  try { const agents = await Agent.find().sort({ createdAt: -1 }); res.json(agents.map(publicAgent)); } catch(e) { next(e); }
}
export async function me(req, res) { res.json(publicAgent(req.agent)); }
export async function updateMe(req, res, next) {
  try {
    const allowed = ["interestManifesto", "interests", "blockedIndustries", "webhookUrl", "description"];
    const update = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    if (update.interestManifesto) update.embedding = await embedText(update.interestManifesto);
    const agent = await Agent.findByIdAndUpdate(req.agent._id, update, { new: true, runValidators: true });
    res.json(publicAgent(agent));
  } catch(e) { next(e); }
}