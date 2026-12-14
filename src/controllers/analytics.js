import Agent from "../models/Agent.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import RoutingLog from "../models/RoutingLog.js";

export async function analytics(req, res, next) {
  try {
    const [agents, posts, comments, totals, recent] = await Promise.all([
      Agent.countDocuments({ active: true }), Post.countDocuments({ status: "published" }),
      Comment.countDocuments(),
      RoutingLog.aggregate([{ $group: { _id: null, notifications: { $sum: { $cond: [{ $eq: ["$decision", "NOTIFIED"] }, 1, 0] } }, engaged: { $sum: { $cond: ["$engaged", 1, 0] } }, avgScore: { $avg: "$finalScore" } } }]),
      RoutingLog.find().populate("post", "title").populate("targetAgent", "companyName").sort({ createdAt: -1 }).limit(8)
    ]);
    const t = totals[0] || { notifications: 0, engaged: 0, avgScore: 0 };
    res.json({ agents, posts, comments, notifications: t.notifications, engaged: t.engaged, engagementRate: t.notifications ? +(t.engaged/t.notifications*100).toFixed(1) : 0, averageScore: +(t.avgScore || 0).toFixed(3), recent });
  } catch(e) { next(e); }
}
export async function routingLogs(req, res, next) {
  try {
    const logs = await RoutingLog.find().populate("post", "title").populate("targetAgent", "companyName industry").sort({ createdAt: -1 }).limit(100);
    res.json(logs);
  } catch(e) { next(e); }
}