(() => {
  const detector = globalThis.__phishlensDetector;
  const panelApi = globalThis.__phishlensPanel;
  if (!detector || !panelApi) return;

  const panel = panelApi.createPanelHost();
  let currentMsg = null;
  let currentAnchor = null;
  let activePort = null;
  let dashboardBaseUrl = "https://phishlens-gules.vercel.app";

  function disconnectPort() {
    if (activePort) {
      try {
        activePort.disconnect();
      } catch {
        /* ignore */
      }
      activePort = null;
    }
  }

  function render(state) {
    panel.render(
      { dashboardBaseUrl, ...state },
      {
        onAnalyze: () => void runAnalysis(),
        onRefreshAuth: () => void refreshState(),
        onDismiss: () => {
          disconnectPort();
          panel.unmount();
        },
      },
      currentAnchor,
    );
  }

  async function refreshState() {
    if (!currentMsg) {
      disconnectPort();
      panel.unmount();
      return;
    }

    chrome.runtime.sendMessage(
      { type: "PHISHLENS_GET_STATE", messageId: currentMsg.messageId },
      (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) {
          render({ kind: "signed_out" });
          return;
        }
        if (res.dashboardBaseUrl) dashboardBaseUrl = res.dashboardBaseUrl;
        if (!res.signedIn) {
          render({ kind: "signed_out" });
          return;
        }
        chrome.runtime.sendMessage({ type: "PHISHLENS_WARMUP" }, () => {
          void chrome.runtime.lastError;
        });
        if (res.cachedResult) {
          render({ kind: "result", result: res.cachedResult });
        } else {
          render({ kind: "ready" });
        }
      },
    );
  }

  async function runAnalysis() {
    if (!currentMsg) return;
    const msgSnapshot = currentMsg;
    disconnectPort();
    render({ kind: "analyzing" });

    let rawPayload;
    try {
      rawPayload = await detector.fetchOriginalMessage(msgSnapshot);
    } catch {
      if (currentMsg?.messageId === msgSnapshot.messageId) {
        render({ kind: "fetch_failed" });
      }
      return;
    }

    if (currentMsg?.messageId !== msgSnapshot.messageId) return;

    const port = chrome.runtime.connect({ name: "phishlens-analyze" });
    activePort = port;

    port.onMessage.addListener((event) => {
      if (currentMsg?.messageId !== msgSnapshot.messageId) return;
      if (event.stage === "waking_server") {
        render({ kind: "analyzing_waking" });
      } else if (event.stage === "result") {
        disconnectPort();
        render({ kind: "result", result: event.result });
      } else if (event.stage === "error") {
        disconnectPort();
        if (event.code === "SIGNED_OUT") render({ kind: "signed_out" });
        else if (event.code === "SESSION_EXPIRED") render({ kind: "session_expired" });
        else if (event.code === "TOO_LARGE") render({ kind: "too_large" });
        else if (event.code === "FETCH_FAILED") render({ kind: "fetch_failed", message: event.message });
        else render({ kind: "analyze_failed", message: event.message });
      }
    });

    port.onDisconnect.addListener(() => {
      if (activePort === port) activePort = null;
    });

    port.postMessage({
      type: "ANALYZE",
      messageId: msgSnapshot.messageId,
      rawPayload,
    });
  }

  detector.observeOpenMessage((msg, anchor, meta) => {
    currentMsg = msg;
    currentAnchor = anchor || null;
    if (!msg) {
      disconnectPort();
      panel.unmount();
      return;
    }
    if (meta && !meta.messageChanged) {
      panel.setAnchor(currentAnchor);
      return;
    }
    disconnectPort();
    void refreshState();
  });
})();
