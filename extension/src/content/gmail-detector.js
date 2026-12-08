((globalScope) => {
  const AI_OVERVIEW_SELECTORS = [
    '[aria-label*="AI overview" i]',
    '[aria-label*="AI summary" i]',
    '[aria-label*="Gemini" i]',
    '[aria-label*="Summarize" i]',
    '[data-testid*="summary" i]',
    '[data-testid*="gemini" i]',
  ];

  const AI_OVERVIEW_TEXT_RE = /^(?:AI\s+overview|Summarize\s+this\s+email|Email\s+summary|Summary)$/i;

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

  function isInsideMessageOrHost(el) {
    if (!el || typeof el.closest !== "function") return false;
    return Boolean(
      el.closest("#phishlens-gmail-host") ||
      el.closest("[data-legacy-message-id]") ||
      el.closest("[data-message-id]") ||
      el.closest(".a3s"),
    );
  }

  function isVisible(el) {
    if (!el) return false;
    // Allow synthetic test DOM nodes that do not compute layout dimensions.
    if (typeof el.offsetHeight === "number" && el.offsetHeight === 0 && typeof el.getBoundingClientRect === "function") {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;
    }
    return true;
  }

  function liftToCardContainer(el, main) {
    let cur = el;
    while (cur && cur.parentElement && cur.parentElement !== main) {
      const parent = cur.parentElement;
      const containsThreadHeader = parent.querySelector && parent.querySelector("h2.hP, h2[data-thread-perm-id]");
      const containsMessages = parent.querySelector && parent.querySelector("[data-legacy-message-id], [data-message-id]");
      if (containsThreadHeader || containsMessages) {
        return cur;
      }
      if (typeof globalScope.getComputedStyle === "function") {
        const cs = globalScope.getComputedStyle(parent);
        if (cs && cs.display && cs.display.includes("flex") && cs.flexDirection === "row") {
          cur = parent;
          continue;
        }
      }
      cur = parent;
    }
    return cur;
  }

  function findAiOverviewContainer(main) {
    if (!main || typeof main.querySelectorAll !== "function") return null;

    for (const selector of AI_OVERVIEW_SELECTORS) {
      const matches = main.querySelectorAll(selector);
      for (const el of matches) {
        if (isInsideMessageOrHost(el) || !isVisible(el)) continue;
        return liftToCardContainer(el, main);
      }
    }

    const labelNodes = main.querySelectorAll("button, [role='button'], h2, h3, [role='heading'], span");
    for (const el of labelNodes) {
      if (isInsideMessageOrHost(el) || !isVisible(el)) continue;
      const text = (el.textContent || "").trim();
      if (!text || text.length > 60) continue;
      if (AI_OVERVIEW_TEXT_RE.test(text)) {
        return liftToCardContainer(el, main);
      }
    }

    return null;
  }

  function findSubjectHeaderBlock(main) {
    if (!main || typeof main.querySelector !== "function") return null;
    const h2 = main.querySelector("h2[data-thread-perm-id], h2.hP");
    if (!h2) return null;
    // Walk up from the subject heading to the full-width thread header row
    // (just before the ancestor that also wraps the message list), so we do not
    // insert inside Gmail's narrow left-aligned .ha title/label wrapper.
    let cur = h2;
    while (cur && cur.parentElement && cur.parentElement !== main) {
      const parent = cur.parentElement;
      const containsMessages = parent.querySelector && parent.querySelector("[data-legacy-message-id], [data-message-id]");
      if (containsMessages) {
        return cur;
      }
      cur = parent;
    }
    return cur;
  }

  function findMessageContainer(main, openMsg) {
    if (!main || !openMsg || typeof main.querySelector !== "function") return null;
    const rawEl =
      (openMsg.legacyMessageId && main.querySelector(`[data-legacy-message-id="${openMsg.legacyMessageId}"]`)) ||
      (openMsg.permMessageId && main.querySelector(`[data-message-id="#${openMsg.permMessageId}"], [data-message-id="${openMsg.permMessageId}"]`)) ||
      main.querySelector("[data-legacy-message-id], [data-message-id]");
    if (!rawEl) return null;
    return (typeof rawEl.closest === "function" && (rawEl.closest('[role="listitem"]') || rawEl.closest(".adn"))) || rawEl;
  }

  /**
   * Choose where to mount the PhishLens panel inline inside Gmail:
   * 1. Directly below Gmail's AI Overview / Gemini summary card (primary).
   * 2. Directly below the thread subject header when no AI Overview is present.
   * 3. Directly above the opened message container.
   */
  function findPanelAnchor(doc, openMsg) {
    if (!doc || !openMsg) return null;
    const main = doc.querySelector('div[role="main"]') || doc;

    const aiOverview = findAiOverviewContainer(main);
    if (aiOverview) {
      return { node: aiOverview, position: "afterend", kind: "ai_overview" };
    }

    const subjectBlock = findSubjectHeaderBlock(main);
    if (subjectBlock) {
      return { node: subjectBlock, position: "afterend", kind: "subject_header" };
    }

    const msgContainer = findMessageContainer(main, openMsg);
    if (msgContainer) {
      return { node: msgContainer, position: "beforebegin", kind: "message" };
    }

    return null;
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
    let lastMessageKey = "";
    let lastAnchorNode = null;
    let scheduled = null;

    const check = () => {
      scheduled = null;
      const msg = detectOpenMessage(document, window.location);
      const anchor = msg ? findPanelAnchor(document, msg) : null;
      const msgKey = msg ? `${msg.messageId}:${msg.ik}` : "";
      const anchorNode = anchor ? anchor.node : null;
      if (msgKey === lastMessageKey && anchorNode === lastAnchorNode) return;
      const messageChanged = msgKey !== lastMessageKey;
      lastMessageKey = msgKey;
      lastAnchorNode = anchorNode;
      onChange(msg, anchor, { messageChanged });
    };

    const scheduleCheck = () => {
      if (scheduled !== null) return;
      scheduled = window.setTimeout(check, 200);
    };

    const observer = new MutationObserver(scheduleCheck);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded", "data-legacy-message-id", "data-message-id"],
    });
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
    findPanelAnchor,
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
