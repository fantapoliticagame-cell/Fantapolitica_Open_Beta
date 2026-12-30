import { useEffect, useState } from "react";

/** Registers the service worker once the page has loaded (fast reopen + offline page). */
export function registerServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

export type InstallMode = "installed" | "prompt" | "ios" | "manual";

function detect(): InstallMode {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (deferred) return "prompt";
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return "ios";
  return "manual";
}

/** Install state: native prompt on Android/Chrome, step-by-step guide on iPhone (Safari has no prompt). */
export function useInstallPrompt() {
  const [mode, setMode] = useState<InstallMode>(() => detect());
  useEffect(() => {
    const update = () => setMode(detect());
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  const install = async (): Promise<boolean> => {
    if (!deferred) return false;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    setMode(detect());
    return outcome === "accepted";
  };
  return { mode, install };
}
