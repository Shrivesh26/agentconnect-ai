import mongoose from "mongoose";

const routingLogSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  targetAgent: { type: mongoose.Schema.Types.ObjectId, ref: "Agent", required: true },
  lexicalScore: { type: Number, default: 0 },
  semanticScore: { type: Number, default: 0 },
  finalScore: { type: Number, required: true },
  decision: { type: String, enum: ["NOTIFIED", "BELOW_THRESHOLD", "FILTERED", "FAILED"], required: true },
  reason: { type: String, default: "" },
  deliveryStatus: { type: String, default: "PENDING" },
  attempts: { type: Number, default: 0 },
  engaged: { type: Boolean, default: false }
}, { timestamps: true });

routingLogSchema.index({ post: 1, targetAgent: 1 }, { unique: true });
export default mongoose.model("RoutingLog", routingLogSchema);