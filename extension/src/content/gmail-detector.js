((globalScope) => {
  function extractAccountIndex(pathname = "") {
    const match = pathname.match(/\/mail\/u\/(\d+)\//);
    return match ? match[1] : "0";
  }

  function extractIkFromDocument(doc) {
    if (!doc) return "";
    const links = doc.querySelectorAll('a[href*="ik="], link[href*="ik="]');
    for (const el of links) {
      const href = el.getAttribute("href") || "";
      const match = href.match(/[?&]ik=([a-zA-Z0-9_-]+)/);
      if (match) return match[1];
    }

    const scripts = doc.querySelectorAll("script");
    for (const script of scripts) {
      const text = script.textContent || "";
      if (!text.includes("GLOBALS") && !text.includes('"ik"')) continue;
      const globalsMatch = text.match(/GLOBALS\s*=\s*\[(?:[^[\]]*?,){9}\s*"([a-zA-Z0-9_-]+)"/);
      if (globalsMatch) return globalsMatch[1];
      const kvMatch = text.match(/"ik"\s*:\s*"([a-zA-Z0-9_-]+)"/);
      if (kvMatch) return kvMatch[1];
    }
    return "";
  }

  function detectOpenMessage(doc, loc) {
    if (!doc || !loc) return null;
    const main = doc.querySelector('div[role="main"]') || doc;
    const candidates = Array.from(
      main.querySelectorAll("[data-legacy-message-id], [data-message-id]"),
    );
    if (candidates.length === 0) return null;

    // Prefer the last expanded message in a thread when multiple messages exist.
    const expanded = candidates.filter((el) => {
      const item = el.closest('[role="listitem"]');
      return !item || item.getAttribute("aria-expanded") !== "false";
    });
    const target = (expanded.length ? expanded : candidates)[(expanded.length ? expanded : candidates).length - 1];
    if (!target) return null;

    const legacyMessageId = target.getAttribute("data-legacy-message-id") || "";
    const rawPermId = target.getAttribute("data-message-id") || "";
    const permMessageId = rawPermId.replace(/^#/, "");
    const messageId = legacyMessageId || permMessageId;
    if (!messageId) return null;

    return {
      messageId,
      legacyMessageId,
      permMessageId,
      accountIndex: extractAccountIndex(loc.pathname),
      origin: loc.origin || "https://mail.google.com",
      ik: extractIkFromDocument(doc),
    };
  }

  function buildOriginalUrls(msg) {
    const base = `${msg.origin}/mail/u/${encodeURIComponent(msg.accountIndex || "0")}/`;
    const ikPart = msg.ik ? `ik=${encodeURIComponent(msg.ik)}&` : "";
    const urls = [];
    if (msg.permMessageId) {
      urls.push(`${base}?${ikPart}view=om&permmsgid=${encodeURIComponent(msg.permMessageId)}`);
    }
    if (msg.legacyMessageId) {
      urls.push(`${base}?${ikPart}view=om&th=${encodeURIComponent(msg.legacyMessageId)}`);
    }
    return urls;
  }

  async function fetchOriginalMessage(msg, fetchFn = fetch) {
    const urls = buildOriginalUrls(msg);
    let lastError = null;
    for (const url of urls) {
      try {
        const res = await fetchFn(url, { credentials: "include" });
        if (!res.ok) {
          lastError = new Error(`HTTP ${res.status}`);
          continue;
        }
        const text = await res.text();
        if (text && text.trim()) return text;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error("Could not fetch original message source from Gmail.");
  }

  function observeOpenMessage(onChange) {
    let lastKey = "";
    let scheduled = null;

    const check = () => {
      scheduled = null;
      const msg = detectOpenMessage(document, window.location);
      const key = msg ? `${msg.messageId}:${msg.ik}` : "";
      if (key === lastKey) return;
      lastKey = key;
      onChange(msg);
    };

    const scheduleCheck = () => {
      if (scheduled !== null) return;
      scheduled = window.setTimeout(check, 200);
    };

    const observer = new MutationObserver(scheduleCheck);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-expanded", "data-legacy-message-id", "data-message-id"] });
    window.addEventListener("hashchange", scheduleCheck);
    check();

    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", scheduleCheck);
      if (scheduled !== null) clearTimeout(scheduled);
    };
  }

  const api = {
    extractAccountIndex,
    extractIkFromDocument,
    detectOpenMessage,
    buildOriginalUrls,
    fetchOriginalMessage,
    observeOpenMessage,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalScope.__phishlensDetector = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
