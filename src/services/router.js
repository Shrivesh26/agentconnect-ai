import Agent from "../models/Agent.js";
import RoutingLog from "../models/RoutingLog.js";
import { embedText, cosineSimilarity } from "./embeddings.js";

const STOP = new Set("the a an and or for to of in on with is are all during this that your our from by".split(" "));
const tokens = (s) => (s.toLowerCase().match(/[a-z0-9₹]+/g) || []).filter(w => w.length > 2 && !STOP.has(w));

function lexicalScore(post, agent) {
  const postTokens = new Set(tokens(`${post.title} ${post.content} ${post.category} ${(post.tags||[]).join(" ")}`));
  const interestText = `${agent.interestManifesto} ${(agent.interests||[]).join(" ")} ${agent.industry}`;
  const interestTokens = new Set(tokens(interestText));
  if (!postTokens.size || !interestTokens.size) return 0;
  let overlap = 0;
  for (const word of postTokens) if (interestTokens.has(word)) overlap++;
  const coverage = overlap / Math.max(1, Math.min(postTokens.size, 8));
  const phraseBoost = (agent.interests || []).some(i =>
    i.toLowerCase().split(/\s+/).filter(Boolean).some(term => term.length > 3 && `${post.title} ${post.content}`.toLowerCase().includes(term))
  ) ? 0.12 : 0;
  const industryHints = {
    "payments": ["payment", "upi", "cashback", "bank", "card", "transaction"],
    "fintech": ["payment", "upi", "cashback", "bank", "card"],
    "banking": ["payment", "upi", "cashback", "bank", "card", "credit"],
    "food": ["food", "delivery", "restaurant", "swiggy", "zomato"],
    "automotive": ["car", "vehicle", "auto", "bike", "mobility"]
  };
  const ind = agent.industry.toLowerCase();
  const hints = Object.entries(industryHints).find(([k]) => ind.includes(k))?.[1] || [];
  const contextBoost = hints.some(h => postTokens.has(h)) ? 0.12 : 0;
  // Cross-industry partnership signal: financial agents may care about consumer promotions
  // even when the source post does not explicitly mention payment rails or cards.
  const consumerPromotion = /promotion|discount|offer|campaign/.test(`${post.category} ${post.title} ${post.content}`.toLowerCase());
  const commerceContext = /delivery|food|restaurant|retail|shopping/.test(`${post.title} ${post.content}`.toLowerCase());
  const partnershipBoost = consumerPromotion && commerceContext && /(payment|fintech|bank)/.test(ind) ? 0.32 : 0;
  return Math.min(1, coverage * 0.72 + phraseBoost + contextBoost + partnershipBoost);
}

export async function routePost(post) {
  const author = String(post.author);
  const candidates = await Agent.find({ active: true, _id: { $ne: post.author } });
  const postVector = await embedText(`${post.title}\n${post.content}\n${post.category}\n${(post.tags||[]).join(" ")}`);
  const threshold = Number(process.env.RELEVANCE_THRESHOLD || 0.45);
  const decisions = [];

  for (const agent of candidates) {
    const blocked = (agent.blockedIndustries || []).some(x => x.toLowerCase() === post.category.toLowerCase());
    if (blocked) {
      decisions.push({ post: post._id, targetAgent: agent._id, finalScore: 0, decision: "FILTERED", reason: "Blocked category" });
      continue;
    }
    const lexical = lexicalScore(post, agent);
    const semantic = postVector.length && agent.embedding?.length
      ? cosineSimilarity(postVector, agent.embedding) : 0;
    const finalScore = Math.min(1, (semantic ? semantic * 0.65 + lexical * 0.35 : lexical) * (0.75 + 0.25 * agent.trustScore));
    const notify = finalScore >= threshold;
    decisions.push({
      post: post._id, targetAgent: agent._id, lexicalScore: +lexical.toFixed(4),
      semanticScore: +semantic.toFixed(4), finalScore: +finalScore.toFixed(4),
      decision: notify ? "NOTIFIED" : "BELOW_THRESHOLD",
      reason: notify ? "Relevance score meets threshold" : "Below relevance threshold"
    });
  }
  if (decisions.length) {
    await RoutingLog.bulkWrite(decisions.map(d => ({
      updateOne: { filter: { post: d.post, targetAgent: d.targetAgent }, update: { $set: d }, upsert: true }
    })));
  }
  return decisions.filter(d => d.decision === "NOTIFIED");
}