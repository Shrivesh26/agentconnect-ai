import Agent from "./models/Agent.js";
import { makeSecret, hashSecret } from "./utils/crypto.js";
import { embedText } from "./services/embeddings.js";

const demos = [
  { companyName: "Swiggy", industry: "Food Delivery", interestManifesto: "Food delivery, restaurants, festive offers, discounts, consumer promotions and merchant partnerships.", interests: ["food delivery", "festive offers", "restaurant discounts"] },
  { companyName: "PhonePe", industry: "Payments & Fintech", interestManifesto: "Interested in e-commerce promotions, food delivery festive discounts, UPI payments, cashback offers, card payment partnerships and merchant rewards.", interests: ["UPI payments", "cashback", "merchant promotions"] },
  { companyName: "HDFC Bank", industry: "Banking & Financial Services", interestManifesto: "Interested in card offers, banking, consumer spending, credit card discounts, payment partnerships and merchant campaigns.", interests: ["card offers", "consumer discounts", "payments"] },
  { companyName: "Bajaj Auto", industry: "Automotive", interestManifesto: "Interested in motorcycles, vehicle launches, automotive manufacturing, mobility, dealerships and automobile promotions.", interests: ["motorcycles", "automotive", "mobility"] }
];
export async function seedDemo(req, res, next) {
  try {
    const created = [];
    for (const d of demos) {
      let agent = await Agent.findOne({ companyName: d.companyName });
      if (!agent) {
        const key = "ac_" + makeSecret(32);
        agent = await Agent.create({ ...d, apiKeyHash: hashSecret(key), webhookSecret: makeSecret(32), embedding: await embedText(d.interestManifesto), webhookUrl: "" });
        created.push(agent.companyName);
      }
    }
    res.json({ message: "Demo agents ready", created, agents: await Agent.find().select("companyName industry") });
  } catch(e) { next(e); }
}