import { RESULT_CACHE_LIMIT } from "./config.js";

export const RESULT_CACHE_KEY = "phishlens_result_cache";

export function toCachedSummary(detail) {
  return {
    id: detail.id,
    created_at: detail.created_at,
    sender_address: detail.sender_address || "",
    subject: detail.subject || "",
    risk_score: detail.risk_score,
    risk_band: detail.risk_band,
    guidance: detail.guidance || "",
    reasons: Array.isArray(detail.reasons)
      ? detail.reasons.slice(0, 5).map((r) => ({
          rank: r.rank,
          group: r.group,
          sentence: r.sentence,
        }))
      : [],
  };
}

export async function getCachedResult(storage, messageId) {
  if (!messageId) return null;
  const data = await storage.get(RESULT_CACHE_KEY);
  const cache = data?.[RESULT_CACHE_KEY];
  if (!cache || typeof cache !== "object" || !cache.items) return null;
  return cache.items[messageId] || null;
}

export async function putCachedResult(storage, messageId, detail, limit = RESULT_CACHE_LIMIT) {
  if (!messageId || !detail) return null;
  const data = await storage.get(RESULT_CACHE_KEY);
  const prev = data?.[RESULT_CACHE_KEY];
  const order = Array.isArray(prev?.order) ? prev.order.filter((id) => id !== messageId) : [];
  const items = prev?.items && typeof prev.items === "object" ? { ...prev.items } : {};

  order.push(messageId);
  items[messageId] = toCachedSummary(detail);

  while (order.length > limit) {
    const oldest = order.shift();
    if (oldest) delete items[oldest];
  }

  await storage.set({ [RESULT_CACHE_KEY]: { order, items } });
  return items[messageId];
}

export async function clearResultCache(storage) {
  await storage.remove(RESULT_CACHE_KEY);
}
