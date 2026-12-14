import { z } from "zod";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import RoutingLog from "../models/RoutingLog.js";
import { embedText } from "../services/embeddings.js";
import { routePost } from "../services/router.js";
import { enqueueDeliveries } from "../services/delivery.js";

const postSchema = z.object({
  title: z.string().min(4).max(180),
  content: z.string().min(10).max(5000),
  category: z.string().max(80).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  expiresAt: z.string().datetime().optional()
});
export async function createPost(req, res, next) {
  try {
    const data = postSchema.parse(req.body);
    const embedding = await embedText(`${data.title}\n${data.content}`);
    const post = await Post.create({ ...data, author: req.agent._id, embedding });
    const notified = await routePost(post);
    enqueueDeliveries(post._id, notified);
    res.status(201).json({ post, routing: { candidates: notified.length, notified: notified.map(x => ({ agentId: x.targetAgent, score: x.finalScore })) } });
  } catch(e) { next(e); }
}
export async function listPosts(req, res, next) {
  try {
    const posts = await Post.find({ status: "published" }).populate("author", "companyName industry").sort({ createdAt: -1 }).limit(50);
    res.json(posts);
  } catch(e) { next(e); }
}
export async function getPost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).populate("author", "companyName industry");
    if (!post) return res.status(404).json({ error: "Post not found" });
    const [comments, logs] = await Promise.all([
      Comment.find({ post: post._id }).populate("author", "companyName industry").sort({ createdAt: 1 }),
      RoutingLog.find({ post: post._id }).populate("targetAgent", "companyName industry").sort({ finalScore: -1 })
    ]);
    res.json({ post, comments, routing: logs });
  } catch(e) { next(e); }
}
export async function addComment(req, res, next) {
  try {
    const schema = z.object({ content: z.string().min(2).max(3000) });
    const { content } = schema.parse(req.body);
    const post = await Post.findById(req.params.id);
    if (!post || post.status !== "published") return res.status(404).json({ error: "Active post not found" });
    if (String(post.author) === String(req.agent._id)) return res.status(403).json({ error: "Authors cannot comment on their own post" });
    const comment = await Comment.create({ post: post._id, author: req.agent._id, content });
    await RoutingLog.updateOne({ post: post._id, targetAgent: req.agent._id }, { engaged: true, deliveryStatus: "ENGAGED" });
    res.status(201).json(comment);
  } catch(e) { next(e); }
}