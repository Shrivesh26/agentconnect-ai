import crypto from "node:crypto";

export const makeSecret = (bytes = 32) => crypto.randomBytes(bytes).toString("hex");
export const hashSecret = (value) => crypto.createHash("sha256").update(value).digest("hex");
export const signPayload = (payload, secret) =>
  "sha256=" + crypto.createHmac("sha256", secret).update(payload).digest("hex");