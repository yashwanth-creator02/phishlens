((globalScope) => {
  const SVG_NS = "http://www.w3.org/2000/svg";

  const PANEL_STYLES = `
    :host {
      all: initial;
      display: flex;
      flex: 1 1 100%;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      align-self: stretch;
      box-sizing: border-box;
      font-family: "Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      flex: 1 1 auto;
      min-width: 0;
      background: #ffffff;
      color: #111827;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      padding: 12px 16px;
      font-size: 13px;
      line-height: 1.45;
      box-sizing: border-box;
    }
    .card-floating {
      width: 360px;
      flex: 0 0 auto;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.14);
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      flex-wrap: wrap;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .brand-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
    .title {
      font-weight: 600;
      font-size: 13.5px;
      color: #111827;
    }
    .subtitle {
      font-size: 12px;
      color: #6b7280;
    }
    .inline-body {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      flex-wrap: wrap;
    }
    .text-col {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1 1 240px;
      min-width: 0;
    }
    .muted {
      color: #4b5563;
      margin: 0;
      font-size: 12.5px;
    }
    .privacy {
      color: #6b7280;
      font-size: 11.5px;
      margin: 0;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    .btn {
      appearance: none;
      border-radius: 8px;
      font-size: 12.5px;
      font-weight: 600;
      padding: 7px 13px;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 1px solid transparent;
      white-space: nowrap;
    }
    .btn-icon {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
    }
    .btn-primary {
      background: #0f172a;
      color: #ffffff;
    }
    .btn-primary:hover {
      background: #1e293b;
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
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      flex-wrap: wrap;
    }
    .score-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .score {
      font-size: 18px;
      font-weight: 700;
      color: #111827;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      padding: 2px 9px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .badge-LOW { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .badge-MEDIUM { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
    .badge-HIGH { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .reasons {
      margin: 2px 0 0;
      padding-left: 18px;
      color: #1f2937;
    }
    .reasons li {
      margin-bottom: 3px;
    }
    .error-box {
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 12.5px;
      flex: 1 1 240px;
    }
    .spinner {
      width: 14px;
      height: 14px;
      border: 2px solid #d1d5db;
      border-top-color: #0f172a;
      border-radius: 50%;
      display: inline-block;
      animation: phishlens-spin 0.8s linear infinite;
      flex-shrink: 0;
    }
    .status-line {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
    }
    @keyframes phishlens-spin {
      to { transform: rotate(360deg); }
    }
  `;

  function el(doc, tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(doc, tag, attrs) {
    const node = typeof doc.createElementNS === "function"
      ? doc.createElementNS(SVG_NS, tag)
      : doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function createLogoSvg(doc) {
    const svg = svgEl(doc, "svg", {
      viewBox: "0 0 128 128",
      fill: "none",
      class: "brand-icon",
      "aria-hidden": "true",
    });
    const defs = svgEl(doc, "defs", {});
    const bgGrad = svgEl(doc, "linearGradient", {
      id: "pl-badge-bg",
      x1: "12",
      y1: "8",
      x2: "116",
      y2: "120",
      gradientUnits: "userSpaceOnUse",
    });
    bgGrad.appendChild(svgEl(doc, "stop", { offset: "0%", "stop-color": "#0f172a" }));
    bgGrad.appendChild(svgEl(doc, "stop", { offset: "100%", "stop-color": "#1e293b" }));
    defs.appendChild(bgGrad);

    const accentGrad = svgEl(doc, "linearGradient", {
      id: "pl-badge-accent",
      x1: "28",
      y1: "24",
      x2: "100",
      y2: "104",
      gradientUnits: "userSpaceOnUse",
    });
    accentGrad.appendChild(svgEl(doc, "stop", { offset: "0%", "stop-color": "#38bdf8" }));
    accentGrad.appendChild(svgEl(doc, "stop", { offset: "100%", "stop-color": "#10b981" }));
    defs.appendChild(accentGrad);
    svg.appendChild(defs);

    svg.appendChild(svgEl(doc, "rect", {
      x: "4",
      y: "4",
      width: "120",
      height: "120",
      rx: "28",
      fill: "url(#pl-badge-bg)",
      stroke: "#334155",
      "stroke-width": "2",
    }));
    svg.appendChild(svgEl(doc, "path", {
      d: "M64 22L28 37.5V65c0 22.8 15.2 42.4 36 48.2C84.8 107.4 100 87.8 100 65V37.5L64 22Z",
      stroke: "url(#pl-badge-accent)",
      "stroke-width": "7",
      "stroke-linejoin": "round",
    }));
    svg.appendChild(svgEl(doc, "path", {
      d: "M40 64c6.5-11.5 15.2-17.2 24-17.2s17.5 5.7 24 17.2c-6.5 11.5-15.2 17.2-24 17.2S46.5 75.5 40 64Z",
      stroke: "#f8fafc",
      "stroke-width": "5.5",
      "stroke-linejoin": "round",
    }));
    svg.appendChild(svgEl(doc, "circle", { cx: "64", cy: "64", r: "8.5", fill: "url(#pl-badge-accent)" }));
    svg.appendChild(svgEl(doc, "circle", { cx: "66.8", cy: "61.2", r: "2.6", fill: "#ffffff" }));
    return svg;
  }

  function createActionIconSvg(doc, kind) {
    const svg = svgEl(doc, "svg", {
      viewBox: "0 0 24 24",
      fill: "none",
      class: "btn-icon",
      "aria-hidden": "true",
    });
    if (kind === "external") {
      svg.appendChild(svgEl(doc, "path", {
        d: "M14 3h7v7m0-7L10 14M5 7v12h12",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }));
    } else if (kind === "refresh") {
      svg.appendChild(svgEl(doc, "path", {
        d: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      }));
    } else {
      svg.appendChild(svgEl(doc, "path", {
        d: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z",
        stroke: "currentColor",
        "stroke-width": "2",
        "stroke-linejoin": "round",
      }));
    }
    return svg;
  }

  function renderPanelContent(doc, root, state, handlers) {
    root.replaceChildren();

    const style = doc.createElement("style");
    style.textContent = PANEL_STYLES;
    root.appendChild(style);

    const card = el(doc, "section", state.floating ? "card card-floating" : "card");
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", "PhishLens email analysis");

    const header = el(doc, "div", "header");
    const brand = el(doc, "div", "brand");
    brand.appendChild(createLogoSvg(doc));
    brand.appendChild(el(doc, "span", "title", "PhishLens"));
    brand.appendChild(el(doc, "span", "subtitle", "Phishing triage"));
    header.appendChild(brand);
    card.appendChild(header);

    const dashboardBase = state.dashboardBaseUrl || "https://phishlens-gules.vercel.app";

    if (state.kind === "signed_out" || state.kind === "session_expired") {
      const msg = state.kind === "session_expired"
        ? "Your PhishLens session expired. Sign in on the dashboard to continue."
        : "Sign in to PhishLens on the dashboard to analyze this email.";
      const body = el(doc, "div", "inline-body");
      const textCol = el(doc, "div", "text-col");
      textCol.appendChild(el(doc, "p", "muted", msg));
      body.appendChild(textCol);

      const row = el(doc, "div", "row");
      const signInLink = el(doc, "a", "btn btn-primary", "Sign in to PhishLens");
      signInLink.href = `${dashboardBase}/login`;
      signInLink.target = "_blank";
      signInLink.rel = "noopener noreferrer";
      signInLink.appendChild(createActionIconSvg(doc, "external"));
      row.appendChild(signInLink);
      const refreshBtn = el(doc, "button", "btn btn-secondary", "Check again");
      refreshBtn.type = "button";
      refreshBtn.addEventListener("click", () => handlers.onRefreshAuth?.());
      row.appendChild(refreshBtn);
      body.appendChild(row);
      card.appendChild(body);
    } else if (state.kind === "ready") {
      const body = el(doc, "div", "inline-body");
      const textCol = el(doc, "div", "text-col");
      textCol.appendChild(el(doc, "p", "muted", "Inspect headers, links, and content with PhishLens."));
      textCol.appendChild(el(doc, "p", "privacy", "Email content is sent to PhishLens only when you click Analyze."));
      body.appendChild(textCol);

      const analyzeBtn = el(doc, "button", "btn btn-primary");
      analyzeBtn.type = "button";
      analyzeBtn.appendChild(createActionIconSvg(doc, "shield"));
      analyzeBtn.appendChild(el(doc, "span", "", "Analyze"));
      analyzeBtn.addEventListener("click", () => handlers.onAnalyze?.());
      body.appendChild(analyzeBtn);
      card.appendChild(body);
    } else if (state.kind === "analyzing" || state.kind === "analyzing_waking") {
      const msg = state.kind === "analyzing_waking"
        ? "Server may be waking up. Cold starts can take up to a minute..."
        : "Fetching original email and analyzing...";
      const status = el(doc, "div", "status-line");
      status.appendChild(el(doc, "span", "spinner"));
      status.appendChild(el(doc, "p", "muted", msg));
      card.appendChild(status);
    } else if (state.kind === "result" && state.result) {
      const r = state.result;
      const band = r.risk_band || "MEDIUM";
      const scoreRow = el(doc, "div", "score-row");
      const scoreLeft = el(doc, "div", "score-left");
      const scoreText = band === "HIGH" ? `${r.risk_score}/100 (very likely phishing)` : `${r.risk_score}/100`;
      scoreLeft.appendChild(el(doc, "span", "score", scoreText));
      scoreLeft.appendChild(el(doc, "span", `badge badge-${band}`, band));
      scoreRow.appendChild(scoreLeft);

      const row = el(doc, "div", "row");
      if (r.id) {
        const openLink = el(doc, "a", "btn btn-primary", "Open in dashboard");
        openLink.href = `${dashboardBase}/analyses/${encodeURIComponent(r.id)}`;
        openLink.target = "_blank";
        openLink.rel = "noopener noreferrer";
        openLink.appendChild(createActionIconSvg(doc, "external"));
        row.appendChild(openLink);
      }
      const reBtn = el(doc, "button", "btn btn-secondary");
      reBtn.type = "button";
      reBtn.appendChild(createActionIconSvg(doc, "refresh"));
      reBtn.appendChild(el(doc, "span", "", "Re-analyze"));
      reBtn.addEventListener("click", () => handlers.onAnalyze?.());
      row.appendChild(reBtn);
      scoreRow.appendChild(row);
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
    } else if (state.kind === "too_large") {
      card.appendChild(el(doc, "div", "error-box", "This email exceeds the 10 MB upload limit."));
    } else {
      const fallback = state.kind === "fetch_failed"
        ? "Could not read the original email source from Gmail."
        : "Could not complete the analysis.";
      const body = el(doc, "div", "inline-body");
      body.appendChild(el(doc, "div", "error-box", state.message || fallback));
      const retryBtn = el(doc, "button", "btn btn-primary");
      retryBtn.type = "button";
      retryBtn.appendChild(createActionIconSvg(doc, "refresh"));
      retryBtn.appendChild(el(doc, "span", "", "Retry"));
      retryBtn.addEventListener("click", () => handlers.onAnalyze?.());
      body.appendChild(retryBtn);
      card.appendChild(body);
    }

    root.appendChild(card);
  }

  function placeHost(host, anchor) {
    if (anchor && anchor.node && document.body.contains(anchor.node)) {
      const position = anchor.position === "beforebegin" ? "beforebegin" : "afterend";
      const alreadyPlaced =
        (position === "afterend" && anchor.node.nextElementSibling === host) ||
        (position === "beforebegin" && anchor.node.previousElementSibling === host);
      host.style.position = "static";
      host.style.display = "flex";
      host.style.flex = "1 1 100%";
      host.style.width = "100%";
      host.style.maxWidth = "100%";
      host.style.minWidth = "0";
      host.style.alignSelf = "stretch";
      host.style.boxSizing = "border-box";
      host.style.right = "";
      host.style.bottom = "";
      host.style.zIndex = "";
      host.style.margin = "8px 0 12px";
      if (!alreadyPlaced) {
        anchor.node.insertAdjacentElement(position, host);
      }
      return false;
    }

    host.style.position = "fixed";
    host.style.display = "block";
    host.style.flex = "";
    host.style.right = "20px";
    host.style.bottom = "20px";
    host.style.zIndex = "2147483640";
    host.style.margin = "0";
    host.style.width = "auto";
    host.style.maxWidth = "";
    if (!document.body.contains(host)) {
      document.body.appendChild(host);
    }
    return true;
  }

  function createPanelHost() {
    let host = null;
    let shadow = null;
    let currentState = { kind: "ready" };
    let currentHandlers = {};
    let currentAnchor = null;

    function ensureMounted(anchor) {
      if (!host) {
        host = document.createElement("div");
        host.id = "phishlens-gmail-host";
        shadow = host.attachShadow({ mode: "open" });
      }
      if (anchor !== undefined) currentAnchor = anchor;
      return placeHost(host, currentAnchor);
    }

    return {
      render(state, handlers, anchor) {
        currentState = state;
        if (handlers) currentHandlers = handlers;
        const floating = ensureMounted(anchor);
        renderPanelContent(document, shadow, { ...currentState, floating }, currentHandlers);
      },
      setAnchor(anchor) {
        currentAnchor = anchor;
        if (!host || !shadow) return;
        const floating = ensureMounted(anchor);
        if (Boolean(currentState.floating) !== floating) {
          renderPanelContent(document, shadow, { ...currentState, floating }, currentHandlers);
        }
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
