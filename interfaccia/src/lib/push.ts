import { apiPost, apiPut } from "@/lib/api";
import type { NotifySettings } from "@/lib/types";

export type PushSupport = "supported" | "ios-install" | "unsupported" | "denied";

export function pushSupport(): PushSupport {
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isIOS && !standalone) return "ios-install"; // iOS: push only for the Home Screen app
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "supported";
}

function b64urlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** MUST be called directly from a tap handler (iOS requirement). Explicit consent = browser permission prompt. */
export async function enablePush(vapidPublicKey: string): Promise<NotifySettings> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Permesso negato: puoi riattivarlo dalle impostazioni del telefono");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(vapidPublicKey) }));
  const json = sub.toJSON();
  return apiPut<NotifySettings>("/notifications/push-subscription", { endpoint: json.endpoint, keys: json.keys });
}

export async function disablePush(): Promise<NotifySettings | null> {
  const sub = await currentSubscription();
  if (!sub) return null;
  const res = await apiPost<NotifySettings>("/notifications/push-subscription/disable", { endpoint: sub.endpoint });
  await sub.unsubscribe();
  return res;
}
