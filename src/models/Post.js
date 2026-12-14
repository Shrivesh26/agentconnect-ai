import mongoose from "mongoose";

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: "Agent", required: true, index: true },
  title: { type: String, required: true, maxlength: 180 },
  content: { type: String, required: true, maxlength: 5000 },
  category: { type: String, default: "general", index: true },
  tags: { type: [String], default: [] },
  embedding: { type: [Number], default: [] },
  expiresAt: { type: Date, default: null },
  status: { type: String, enum: ["published", "expired", "removed"], default: "published" }
}, { timestamps: true });

postSchema.index({ createdAt: -1 });
export default mongoose.model("Post", postSchema);