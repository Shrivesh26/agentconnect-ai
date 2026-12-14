import OpenAI from "openai";

let client;
function getClient() {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

export async function embedText(text) {
  const ai = getClient();
  if (!ai) return [];
  try {
    const result = await ai.embeddings.create({
      model: process.env.EMBEDDING_MODEL || "text-embedding-3-small",
      input: text.slice(0, 8000)
    });
    return result.data[0].embedding;
  } catch (error) {
    console.warn("Embedding unavailable; using lexical fallback:", error.message);
    return [];
  }
}

export function cosineSimilarity(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i]*b[i]; na += a[i]*a[i]; nb += b[i]*b[i]; }
  return na && nb ? Math.max(0, dot / (Math.sqrt(na) * Math.sqrt(nb))) : 0;
}