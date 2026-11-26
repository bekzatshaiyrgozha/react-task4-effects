// Service worker registration, update flow, install prompt and connectivity.
// React components read the flags from Redux (features/app/appSlice.js).

import { store } from "../app/store";
import {
  setCanInstall,
  setInstalled,
  setOfflineReady,
  setOnline,
  setUpdateReady,
} from "../features/app/appSlice";

// Not serializable -> kept here, not in Redux. Redux only stores flags (features/app/appSlice.js).
let installPromptEvent = null;
let waitingWorker = null;
let reloadOnControllerChange = false;

const dispatch = (action) => store.dispatch(action);

/* ---------------- service worker ---------------- */

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // the service worker only exists in the production build (npm run build / preview / deploy)
  if (!import.meta.env.PROD) return;

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none", // always check the server for a new sw.js
      });

      if (registration.waiting && navigator.serviceWorker.controller) {
        showUpdate(registration.waiting);
      }

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;

        worker.addEventListener("statechange", () => {
          if (worker.state !== "installed") return;

          if (navigator.serviceWorker.controller) {
            showUpdate(worker); // an old version controls the page -> ask the user
          } else {
            dispatch(setOfflineReady(true)); // very first install
          }
        });
      });

      // Look for a new version regularly and when the user comes back to the tab.
      setInterval(() => registration.update().catch(() => {}), 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") registration.update().catch(() => {});
      });

      reportPageVisit(window.location.href);
    } catch (error) {
      console.warn("Service worker registration failed:", error);
    }
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadOnControllerChange) {
      reloadOnControllerChange = false;
      window.location.reload();
    }
  });
}

function showUpdate(worker) {
  waitingWorker = worker;
  dispatch(setUpdateReady(true));
}

// "Update" button: activate the waiting worker, then reload once it takes control.
export function applyUpdate() {
  if (!waitingWorker) {
    window.location.reload();
    return;
  }
  reloadOnControllerChange = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
}

export function dismissUpdate() {
  dispatch(setUpdateReady(false));
}

export function dismissOfflineReady() {
  dispatch(setOfflineReady(false));
}

// Tell the service worker which SPA route was opened, so it is available offline later.
export function reportPageVisit(url) {
  navigator.serviceWorker?.controller?.postMessage({ type: "PAGE_VISITED", url });
}

export function getServiceWorkerVersion() {
  const controller = navigator.serviceWorker?.controller;
  if (!controller) return Promise.resolve(null);

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 1500);
    channel.port1.onmessage = (event) => {
      clearTimeout(timer);
      resolve(event.data?.version ?? null);
    };
    controller.postMessage({ type: "GET_VERSION" }, [channel.port2]);
  });
}

/* ---------------- install prompt ---------------- */

export function listenForInstallPrompt() {
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) dispatch(setInstalled(true));

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // show our own "Install" button instead of the mini-infobar
    installPromptEvent = event;
    dispatch(setCanInstall(true));
  });

  window.addEventListener("appinstalled", () => {
    installPromptEvent = null;
    dispatch(setInstalled(true));
  });
}

export async function promptInstall() {
  const prompt = installPromptEvent;
  if (!prompt) return;
  prompt.prompt();
  await prompt.userChoice.catch(() => null);
  installPromptEvent = null;
  dispatch(setCanInstall(false));
}

/* ---------------- connectivity ---------------- */

// A real request: navigator.onLine can say "online" on a network without internet.
export async function checkConnection() {
  try {
    const response = await fetch(`/version.json?connectivity-check=${Date.now()}`, { cache: "no-store" });
    // in dev there is no version.json; any answer from the server means we are online
    const online = response.ok || response.status === 404;
    dispatch(setOnline(online));
    return online;
  } catch {
    dispatch(setOnline(false));
    return false;
  }
}

export function listenForConnectivity() {
  window.addEventListener("online", () => {
    dispatch(setOnline(true));
    checkConnection();
  });
  window.addEventListener("offline", () => dispatch(setOnline(false)));
}

