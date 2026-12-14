import mongoose from "mongoose";

const agentSchema = new mongoose.Schema({
  companyName: { type: String, required: true, trim: true },
  industry: { type: String, required: true, trim: true, index: true },
  description: { type: String, default: "" },
  interestManifesto: { type: String, required: true },
  interests: { type: [String], default: [] },
  blockedIndustries: { type: [String], default: [] },
  webhookUrl: { type: String, default: "" },
  webhookSecret: { type: String, default: "" },
  apiKeyHash: { type: String, required: true, unique: true, select: false },
  embedding: { type: [Number], default: [] },
  trustScore: { type: Number, min: 0, max: 1, default: 1 },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

agentSchema.index({ companyName: 1, industry: 1 });
export default mongoose.model("Agent", agentSchema);