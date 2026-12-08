import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildOriginalUrls, extractAccountIndex, findPanelAnchor } = require("../src/content/gmail-detector.js");
const { renderPanelContent } = require("../src/content/panel.js");

function createFakeDoc() {
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.className = "";
      this._text = "";
      this.attributes = {};
      this.listeners = {};
    }
    get textContent() {
      return this._text + this.children.map((c) => c.textContent).join("");
    }
    set textContent(val) {
      this._text = String(val);
      this.children = [];
    }
    appendChild(child) {
      this.children.push(child);
      return child;
    }
    replaceChildren(...nodes) {
      this.children = [...nodes];
    }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    }
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    }
    findAll(pred) {
      const out = [];
      for (const child of this.children) {
        if (pred(child)) out.push(child);
        out.push(...child.findAll(pred));
      }
      return out;
    }
  }
  return {
    createElement: (tag) => new FakeNode(tag),
    FakeNode,
  };
}

test("buildOriginalUrls builds Gmail view=om URLs with account index and ik", () => {
  assert.equal(extractAccountIndex("/mail/u/2/#inbox/abc"), "2");
  assert.equal(extractAccountIndex("/mail/u/0/#all/123"), "0");
  const urls = buildOriginalUrls({
    origin: "https://mail.google.com",
    accountIndex: "1",
    ik: "ik999",
    legacyMessageId: "18f123",
    permMessageId: "msg-a:r456",
  });
  assert.deepEqual(urls, [
    "https://mail.google.com/mail/u/1/?ik=ik999&view=om&permmsgid=msg-a%3Ar456",
    "https://mail.google.com/mail/u/1/?ik=ik999&view=om&th=18f123",
  ]);
});

test("renderPanelContent renders result safely via textContent without HTML injection", () => {
  const doc = createFakeDoc();
  const root = new doc.FakeNode("shadow");

  renderPanelContent(
    doc,
    root,
    {
      kind: "result",
      dashboardBaseUrl: "https://phishlens-gules.vercel.app",
      result: {
        id: "an-99",
        risk_score: 10,
        risk_band: "LOW",
        guidance: "No strong warning signs were found. Stay careful with links and requests.",
        reasons: [{ sentence: '<img src=x onerror="alert(1)"> Suspicious test string' }],
      },
    },
    {},
  );

  const imgs = root.findAll((n) => n.tagName === "img");
  assert.equal(imgs.length, 0);
  const closeBtns = root.findAll((n) => n.tagName === "button" && /minimize|close/i.test(n.attributes["aria-label"] || ""));
  assert.equal(closeBtns.length, 0);
  const svgs = root.findAll((n) => n.tagName === "svg");
  assert.ok(svgs.length >= 2);
  const text = root.textContent;
  assert.match(text, /10\/100/);
  assert.match(text, /No strong warning signs/);
  assert.doesNotMatch(text, /\bSafe\b/);
  assert.ok(text.includes('<img src=x onerror="alert(1)">'));
  const links = root.findAll((n) => n.tagName === "a");
  assert.equal(links[0].href, "https://phishlens-gules.vercel.app/analyses/an-99");
});

test("findPanelAnchor prioritizes AI Overview, then full-width subject header, then message container", () => {
  const aiNode = {
    getAttribute: () => "AI overview",
    closest: () => null,
    parentElement: null,
  };
  const fullWidthHeaderRow = {
    parentElement: null,
    querySelector: () => null,
  };
  const narrowSubjectBox = {
    closest: () => null,
    parentElement: fullWidthHeaderRow,
  };
  const msgNode = {
    closest: () => null,
    parentElement: null,
  };

  const makeMain = ({ ai = null, header = null, msg = null }) => {
    const main = {
      querySelectorAll: (sel) => (sel.includes("AI overview") && ai ? [ai] : []),
      querySelector: (sel) => {
        if (sel.includes("h2") && header) return header;
        if (sel.includes("data-legacy-message-id") && msg) return msg;
        return null;
      },
    };
    const threadCol = {
      parentElement: main,
      querySelector: (sel) => (sel.includes("data-legacy-message-id") && msg ? msg : null),
    };
    fullWidthHeaderRow.parentElement = threadCol;
    return main;
  };

  const openMsg = { legacyMessageId: "18f123", permMessageId: "msg-a:r456" };

  const a1 = findPanelAnchor(
    { querySelector: () => makeMain({ ai: aiNode, header: narrowSubjectBox, msg: msgNode }) },
    openMsg,
  );
  assert.equal(a1.kind, "ai_overview");
  assert.equal(a1.position, "afterend");
  assert.equal(a1.node, aiNode);

  const a2 = findPanelAnchor(
    { querySelector: () => makeMain({ ai: null, header: narrowSubjectBox, msg: msgNode }) },
    openMsg,
  );
  assert.equal(a2.kind, "subject_header");
  assert.equal(a2.position, "afterend");
  assert.equal(a2.node, fullWidthHeaderRow);

  const a3 = findPanelAnchor(
    { querySelector: () => makeMain({ ai: null, header: null, msg: msgNode }) },
    openMsg,
  );
  assert.equal(a3.kind, "message");
  assert.equal(a3.position, "beforebegin");
  assert.equal(a3.node, msgNode);
});

test("renderPanelContent renders signed_out, waking, too_large, and retryable error states", () => {
  const doc = createFakeDoc();
  const root = new doc.FakeNode("shadow");

  renderPanelContent(doc, root, { kind: "signed_out" }, {});
  assert.match(root.textContent, /Sign in to PhishLens/);

  renderPanelContent(doc, root, { kind: "analyzing_waking" }, {});
  assert.match(root.textContent, /Server may be waking up/);

  renderPanelContent(doc, root, { kind: "too_large" }, {});
  assert.match(root.textContent, /10 MB/);

  let retried = false;
  renderPanelContent(doc, root, { kind: "fetch_failed" }, { onAnalyze: () => { retried = true; } });
  const retryBtn = root.findAll((n) => n.tagName === "button" && n.textContent === "Retry")[0];
  retryBtn.listeners.click();
  assert.equal(retried, true);
});
