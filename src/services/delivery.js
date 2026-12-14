import crypto from "node:crypto";
import Agent from "../models/Agent.js";
import Post from "../models/Post.js";
import RoutingLog from "../models/RoutingLog.js";
import { signPayload } from "../utils/crypto.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const queue = [];
let running = false;

export function enqueueDeliveries(postId, decisions) {
  for (const decision of decisions) queue.push({ postId, decision, attempt: 0 });
  processQueue();
}

async function processQueue() {
  if (running) return;
  running = true;
  while (queue.length) {
    const job = queue.shift();
    await deliver(job);
  }
  running = false;
}

async function deliver({ postId, decision, attempt }) {
  const [post, agent] = await Promise.all([
    Post.findById(postId).populate("author", "companyName"),
    Agent.findById(decision.targetAgent)
  ]);
  if (!post || !agent?.webhookUrl || !agent.webhookSecret) {
    await RoutingLog.updateOne({ post: postId, targetAgent: decision.targetAgent }, { deliveryStatus: "NO_WEBHOOK" });
    return;
  }
  const deliveryId = crypto.randomUUID();
  const body = JSON.stringify({
    event: "post.relevant", deliveryId,
    post: { id: String(post._id), title: post.title, content: post.content, category: post.category, author: post.author?.companyName },
    routing: { score: decision.finalScore }, createdAt: new Date().toISOString()
  });
  const signature = signPayload(body, agent.webhookSecret);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Number(process.env.WEBHOOK_TIMEOUT_MS || 5000));
    const response = await fetch(agent.webhookUrl, {
      method: "POST", headers: { "content-type": "application/json", "X-AgentConnect-Signature": signature, "X-AgentConnect-Delivery": deliveryId },
      body, signal: controller.signal
    });
    clearTimeout(timer);
    if (!response.ok) throw new Error(`Webhook returned ${response.status}`);
    await RoutingLog.updateOne({ post: postId, targetAgent: agent._id }, { deliveryStatus: "DELIVERED", $inc: { attempts: 1 } });
  } catch (err) {
    await RoutingLog.updateOne({ post: postId, targetAgent: agent._id }, { deliveryStatus: "RETRYING", $inc: { attempts: 1 } });
    if (attempt < 3) { await sleep(500 * (2 ** attempt)); queue.push({ postId, decision, attempt: attempt + 1 }); }
    else await RoutingLog.updateOne({ post: postId, targetAgent: agent._id }, { deliveryStatus: "FAILED" });
  }
}