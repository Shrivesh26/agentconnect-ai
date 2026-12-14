import mongoose from "mongoose";

const commentSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "Agent", required: true },
  content: { type: String, required: true, maxlength: 3000 }
}, { timestamps: true });

export default mongoose.model("Comment", commentSchema);