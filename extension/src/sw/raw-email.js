import { MAX_MESSAGE_BYTES } from "./config.js";

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeHtmlEntities(text) {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, entity) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

/**
 * Extract raw RFC 2822 email text from either direct raw text or Gmail's view=om HTML wrapper.
 */
export function extractRawEmail(payload) {
  if (typeof payload !== "string" || !payload.trim()) {
    throw new Error("EMPTY_SOURCE");
  }

  let raw = payload.replace(/^\uFEFF/, "");
  const trimmedStart = raw.trimStart().toLowerCase();

  if (trimmedStart.startsWith("<!doctype") || trimmedStart.startsWith("<html")) {
    const specificPre =
      raw.match(/<pre[^>]*(?:id|class)=["'][^"']*raw_message_text[^"']*["'][^>]*>([\s\S]*?)<\/pre>/i) ||
      raw.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
    if (!specificPre || !specificPre[1].trim()) {
      throw new Error("INVALID_SOURCE");
    }
    raw = decodeHtmlEntities(specificPre[1]);
  }

  raw = raw.replace(/^\r?\n+/, "");
  const headerBlock = raw.split(/\r?\n\r?\n/, 1)[0] || "";
  if (!/^[A-Za-z0-9-]+:\s*/m.test(headerBlock)) {
    throw new Error("INVALID_SOURCE");
  }

  return raw;
}

export function validateMessageSize(raw, maxBytes = MAX_MESSAGE_BYTES) {
  const byteLength = new TextEncoder().encode(raw).byteLength;
  return { ok: byteLength <= maxBytes, byteLength };
}
