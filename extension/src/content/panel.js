((globalScope) => {
  const PANEL_STYLES = `
    :host {
      all: initial;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 336px;
      background: #ffffff;
      color: #111827;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.14);
      padding: 14px 16px;
      font-size: 13px;
      line-height: 1.45;
      box-sizing: border-box;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .title {
      font-weight: 600;
      font-size: 14px;
      color: #111827;
    }
    .close-btn {
      background: transparent;
      border: 0;
      color: #6b7280;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .close-btn:hover {
      background: #f3f4f6;
      color: #111827;
    }
    .muted {
      color: #4b5563;
      margin: 0 0 10px;
      font-size: 12.5px;
    }
    .privacy {
      color: #6b7280;
      font-size: 11.5px;
      margin: 8px 0 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }
    .btn {
      appearance: none;
      border-radius: 8px;
      font-size: 12.5px;
      font-weight: 600;
      padding: 7px 12px;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid transparent;
    }
    .btn-primary {
      background: #111827;
      color: #ffffff;
    }
    .btn-primary:hover {
      background: #1f2937;
    }
    .btn-secondary {
      background: #f9fafb;
      color: #111827;
      border-color: #d1d5db;
    }
    .btn-secondary:hover {
      background: #f3f4f6;
    }
    .score-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .score {
      font-size: 22px;
      font-weight: 700;
      color: #111827;
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      padding: 2px 8px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .badge-LOW { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .badge-MEDIUM { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
    .badge-HIGH { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .reasons {
      margin: 8px 0 10px;
      padding-left: 18px;
      color: #1f2937;
    }
    .reasons li {
      margin-bottom: 4px;
    }
    .error-box {
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 10px;
      font-size: 12.5px;
    }
  `;

  function el(doc, tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function renderPanelContent(doc, root, state, handlers) {
    root.replaceChildren();

    const style = doc.createElement("style");
    style.textContent = PANEL_STYLES;
    root.appendChild(style);

    const card = el(doc, "section", "card");
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", "PhishLens analysis");

    const header = el(doc, "div", "header");
    header.appendChild(el(doc, "span", "title", "PhishLens"));
    const closeBtn = el(doc, "button", "close-btn", "x");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Minimize PhishLens panel");
    closeBtn.addEventListener("click", () => handlers.onDismiss?.());
    header.appendChild(closeBtn);
    card.appendChild(header);

    const dashboardBase = state.dashboardBaseUrl || "https://phishlens-gules.vercel.app";

    if (state.kind === "signed_out" || state.kind === "session_expired") {
      const msg = state.kind === "session_expired"
        ? "Your PhishLens session expired. Sign in on the dashboard to continue."
        : "Sign in to PhishLens on the dashboard to analyze this email.";
      card.appendChild(el(doc, "p", "muted", msg));
      const row = el(doc, "div", "row");
      const signInLink = el(doc, "a", "btn btn-primary", "Sign in to PhishLens");
      signInLink.href = `${dashboardBase}/login`;
      signInLink.target = "_blank";
      signInLink.rel = "noopener noreferrer";
      row.appendChild(signInLink);
      const refreshBtn = el(doc, "button", "btn btn-secondary", "Check again");
      refreshBtn.type = "button";
      refreshBtn.addEventListener("click", () => handlers.onRefreshAuth?.());
      row.appendChild(refreshBtn);
      card.appendChild(row);
    } else if (state.kind === "ready") {
      card.appendChild(el(doc, "p", "muted", "Check this message with the PhishLens model."));
      const row = el(doc, "div", "row");
      const analyzeBtn = el(doc, "button", "btn btn-primary", "Analyze");
      analyzeBtn.type = "button";
      analyzeBtn.addEventListener("click", () => handlers.onAnalyze?.());
      row.appendChild(analyzeBtn);
      card.appendChild(row);
      card.appendChild(el(doc, "p", "privacy", "Email content is sent to PhishLens only when you click Analyze."));
    } else if (state.kind === "analyzing" || state.kind === "analyzing_waking") {
      const msg = state.kind === "analyzing_waking"
        ? "Server may be waking up. Cold starts can take up to a minute..."
        : "Fetching original email and analyzing...";
      card.appendChild(el(doc, "p", "muted", msg));
    } else if (state.kind === "result" && state.result) {
      const r = state.result;
      const band = r.risk_band || "MEDIUM";
      const scoreRow = el(doc, "div", "score-row");
      const scoreText = band === "HIGH" ? `${r.risk_score}/100 (very likely phishing)` : `${r.risk_score}/100`;
      scoreRow.appendChild(el(doc, "span", "score", scoreText));
      scoreRow.appendChild(el(doc, "span", `badge badge-${band}`, band));
      card.appendChild(scoreRow);

      if (r.guidance) {
        card.appendChild(el(doc, "p", "muted", r.guidance));
      }

      if (Array.isArray(r.reasons) && r.reasons.length > 0) {
        const list = el(doc, "ul", "reasons");
        for (const reason of r.reasons.slice(0, 5)) {
          list.appendChild(el(doc, "li", "", reason.sentence));
        }
        card.appendChild(list);
      }

      const row = el(doc, "div", "row");
      if (r.id) {
        const openLink = el(doc, "a", "btn btn-primary", "Open in dashboard");
        openLink.href = `${dashboardBase}/analyses/${encodeURIComponent(r.id)}`;
        openLink.target = "_blank";
        openLink.rel = "noopener noreferrer";
        row.appendChild(openLink);
      }
      const reBtn = el(doc, "button", "btn btn-secondary", "Re-analyze");
      reBtn.type = "button";
      reBtn.addEventListener("click", () => handlers.onAnalyze?.());
      row.appendChild(reBtn);
      card.appendChild(row);
    } else if (state.kind === "too_large") {
      card.appendChild(el(doc, "div", "error-box", "This email exceeds the 10 MB upload limit."));
    } else {
      const fallback = state.kind === "fetch_failed"
        ? "Could not read the original email source from Gmail."
        : "Could not complete the analysis.";
      card.appendChild(el(doc, "div", "error-box", state.message || fallback));
      const row = el(doc, "div", "row");
      const retryBtn = el(doc, "button", "btn btn-primary", "Retry");
      retryBtn.type = "button";
      retryBtn.addEventListener("click", () => handlers.onAnalyze?.());
      row.appendChild(retryBtn);
      card.appendChild(row);
    }

    root.appendChild(card);
  }

  function createPanelHost() {
    let host = null;
    let shadow = null;
    let currentState = { kind: "ready" };
    let currentHandlers = {};

    function ensureMounted() {
      if (host && document.body.contains(host)) return;
      host = document.createElement("div");
      host.id = "phishlens-gmail-host";
      host.style.position = "fixed";
      host.style.right = "20px";
      host.style.bottom = "20px";
      host.style.zIndex = "2147483640";
      shadow = host.attachShadow({ mode: "open" });
      document.body.appendChild(host);
    }

    return {
      render(state, handlers) {
        currentState = state;
        if (handlers) currentHandlers = handlers;
        ensureMounted();
        renderPanelContent(document, shadow, currentState, currentHandlers);
      },
      unmount() {
        if (host && host.parentNode) {
          host.parentNode.removeChild(host);
        }
        host = null;
        shadow = null;
      },
    };
  }

  const api = { renderPanelContent, createPanelHost };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalScope.__phishlensPanel = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
