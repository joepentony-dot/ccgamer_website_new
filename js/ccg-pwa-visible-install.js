/* ============================================================
   CCG VISIBLE APP INSTALLATION
   ------------------------------------------------------------
   Controls the dedicated installation page. The public navigation
   route itself is owned exclusively by js/ccg-nav-core.js so this
   module must never append, rebuild or reorder navigation links.
============================================================ */

(function () {
  "use strict";

  if (window.CCG_PWA_VISIBLE_INSTALL_READY) return;
  window.CCG_PWA_VISIBLE_INSTALL_READY = true;

  const INSTALL_CSS = "/resources/css/ccg-pwa-install-page.css";
  const state = {
    deferredPrompt: null,
    prompting: false,
    webInstallTried: false,
    installed: false
  };

  function isStandalone() {
    return window.matchMedia?.("(display-mode: standalone)").matches
      || window.matchMedia?.("(display-mode: minimal-ui)").matches
      || window.navigator.standalone === true;
  }

  // Only offer the current page’s linked CCG manifest, from a top-level tab.
  function canRequestWebInstall() {
    return !state.webInstallTried && window.isSecureContext && window.top === window
      && typeof navigator.install === "function" && Boolean(document.querySelector("[data-ccg-pwa-install-page]"));
  }

  function isIosSafari() {
    const agent = navigator.userAgent || "";
    const platform = navigator.platform || "";
    const ios = /iPad|iPhone|iPod/.test(agent)
      || (platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios && /WebKit/.test(agent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(agent);
  }

  function ensureInstallStyles() {
    if (!document.querySelector("[data-ccg-pwa-install-page]")) return;
    if (document.querySelector(`link[href="${INSTALL_CSS}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = INSTALL_CSS;
    link.setAttribute("data-ccg-pwa-install-page-styles", "true");
    document.head.appendChild(link);
  }

  function statusNodes() {
    return {
      button: document.querySelector("[data-ccg-pwa-install-action]"),
      status: document.querySelector("[data-ccg-pwa-status]")
    };
  }

  function setStatus(message, buttonLabel, disabled = false) {
    const { button, status } = statusNodes();
    if (status) status.textContent = message;
    if (button && buttonLabel) button.textContent = buttonLabel;
    if (button) {
      if (disabled && document.activeElement === button) status?.focus({ preventScroll: true });
      button.disabled = disabled;
    }
  }

  function refreshInstallPage(message) {
    if (!document.querySelector("[data-ccg-pwa-install-page]")) return;

    if (state.installed || isStandalone()) {
      setStatus(state.installed ? "Your browser confirmed the installation. Look for CCG in your apps."
        : "You’re using CCG in an app window.", "CCG App Installed", true);
    } else if (state.prompting) {
      setStatus("Confirm or cancel in your browser.", "Opening…", true);
    } else if (canRequestWebInstall()) {
      setStatus("Ask your browser to install CCG or open it if it’s already installed.", "Install or open CCG");
    } else if (state.deferredPrompt) {
      setStatus("Your browser is ready. Select Install CCG App to confirm.", "Install CCG App");
    } else {
      setStatus(message || (isIosSafari()
        ? "In Safari, use Share to add CCG to your Home Screen."
        : "No install prompt here. Check the steps for your browser below."), "View install steps");
    }
  }

  function showSteps() {
    // A tablet requesting the desktop site can look like a Linux computer.
    // Keep all routes together when the browser does not identify the OS.
    const agent = navigator.userAgent || "";
    const target = isIosSafari() ? "apple-install"
      : /Android/i.test(agent) ? "android-install"
      : /Windows/i.test(agent) ? "desktop-install" : "install-steps";
    const steps = document.getElementById(target) || document.querySelector(".ccg-pwa-install-grid");
    steps?.focus({ preventScroll: true });
    steps?.scrollIntoView({ block: "start" });
  }

  async function requestInstall() {
    if (state.installed || isStandalone() || state.prompting) return;
    const promptEvent = state.deferredPrompt;
    const useWebInstall = canRequestWebInstall();
    if (!useWebInstall && !promptEvent) {
      showSteps();
      return;
    }

    // Each prompt can be used only once, including on cancellation or error.
    state.deferredPrompt = null;
    state.prompting = true;
    refreshInstallPage();
    let message;
    try {
      if (useWebInstall) {
        // Stay inside the original click. Never retry with a second prompt automatically.
        state.webInstallTried = true;
        await navigator.install();
        message = "Your browser installed or opened CCG. Check your apps for its icon.";
        return;
      }
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      message = choice?.outcome === "accepted"
        ? "Request accepted. Check your apps for CCG."
        : "Installation cancelled. You can still use CCG in your browser.";
    } catch (error) {
      message = useWebInstall
        ? "Your browser didn’t complete the request. Try the steps below or bookmark CCG Home."
        : "The prompt couldn’t open. Try the steps below or bookmark CCG Home.";
    } finally {
      state.prompting = false;
      refreshInstallPage(message);
    }
  }

  function bindInstallPage() {
    const { button } = statusNodes();
    if (!button || button.dataset.ccgPwaBound === "true") return;
    button.dataset.ccgPwaBound = "true";
    button.addEventListener("click", () => { void requestInstall(); });
    refreshInstallPage();
  }

  function init() {
    ensureInstallStyles();
    bindInstallPage();
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    if (state.prompting || typeof event.prompt !== "function" || state.installed || isStandalone()) return;
    event.preventDefault();
    state.deferredPrompt = event;
    refreshInstallPage();
  });

  window.addEventListener("appinstalled", () => {
    state.installed = true;
    state.deferredPrompt = null;
    refreshInstallPage();
  });

  window.CCGPWAInstall = Object.freeze({
    requestInstall,
    refresh: () => refreshInstallPage(),
    isInstalled: () => state.installed || isStandalone()
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();