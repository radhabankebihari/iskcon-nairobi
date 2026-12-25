"use client";

import { getDeviceId, readSyncState, writeSyncState } from "@/lib/pushDeviceStore";
import { needsPushSync, previousEndpointFor, wasRemovedAsExpired } from "@/lib/pushSyncPolicy";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

const SUBSCRIBE_TIMEOUT_MS = 20_000;

export const PUSH_FEATURE_KEYS = [
  "iskcon-calendar-notifications",
  "iskcon-noticeboard-notifications",
];

export function urlBase64ToUint8Array(
  base64String: string
): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) {
    return "";
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function subscriptionToJson(subscription: PushSubscription) {
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: arrayBufferToBase64Url(subscription.getKey("p256dh")),
      auth: arrayBufferToBase64Url(subscription.getKey("auth")),
    },
  };
}

function preferences() {
  return {
    calendar: window.localStorage.getItem("iskcon-calendar-notifications") === "enabled",
    noticeboard: window.localStorage.getItem("iskcon-noticeboard-notifications") === "enabled",
  };
}

async function currentSubscription(
  registration: ServiceWorkerRegistration
): Promise<PushSubscription | null> {
  try {
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/** A subscription made with an older server key can never be delivered to. */
function usesCurrentServerKey(subscription: PushSubscription) {
  const key = subscription.options?.applicationServerKey;
  if (!key || !VAPID_PUBLIC_KEY) return true;

  const current = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  const existing = new Uint8Array(key);
  return existing.length === current.length && existing.every((byte, index) => byte === current[index]);
}

async function subscribeToPush(
  registration: ServiceWorkerRegistration
): Promise<PushSubscription | null> {
  try {
    if (!VAPID_PUBLIC_KEY) {
      return null;
    }

    // Edge can leave this pending forever after several quick subscriptions,
    // which would hold up every later change. The next page view tries again.
    return await Promise.race([
      registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }),
      new Promise<null>((resolve) => setTimeout(resolve, SUBSCRIBE_TIMEOUT_MS, null)),
    ]);
  } catch {
    return null;
  }
}

type SyncResult = "saved" | "expired" | "failed";

/**
 * Tell the server about this device's subscription, but only when something
 * changed: a new endpoint, new preferences, or a day since the last sync.
 */
async function syncNow(subscription: PushSubscription): Promise<SyncResult> {
  try {
    const current = { endpoint: subscription.endpoint, ...preferences() };
    const last = await readSyncState();
    if (!needsPushSync(last, current, Date.now())) return "saved";

    const response = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscriptionToJson(subscription),
        deviceId: await getDeviceId(),
        previousEndpoint: previousEndpointFor(last, subscription.endpoint),
        preferences: { calendar: current.calendar, noticeboard: current.noticeboard },
      }),
    });

    if (!response.ok) return "failed";
    await writeSyncState({ ...current, syncedAt: Date.now() });
    const result = (await response.json().catch(() => null)) as { created?: unknown } | null;
    return wasRemovedAsExpired(last, subscription.endpoint, result?.created === true) ? "expired" : "saved";
  } catch {
    return "failed";
  }
}

// Several components ask for a sync as the page loads. Every change to this
// device's subscription runs one after another, each reading the subscription
// afresh, so a late call cannot save one that an earlier call replaced. Once the
// first has saved its state, the rest find nothing changed and send nothing.
let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

export function syncPushPreferences(registration: ServiceWorkerRegistration | null): Promise<void> {
  return inTurn(async () => {
    if (!registration) return;

    const subscription = await currentSubscription(registration);
    if (subscription) {
      await syncNow(subscription);
    }
  });
}

/** Replace the subscription. The server swaps the row, named by previousEndpoint. */
async function renewSubscription(registration: ServiceWorkerRegistration, old: PushSubscription | null) {
  try {
    await old?.unsubscribe();
  } catch {
    // A fresh subscription below replaces it either way.
  }
  return subscribeToPush(registration);
}

/**
 * Subscribe this device and save it on the server. Returns null when either
 * step fails, so callers never report notifications as on when they are not.
 *
 * A subscription the server removed as expired is replaced. A working one is
 * never replaced just to be safe: browsers limit how often a site may subscribe.
 */
export function enablePushOnDevice(
  registration: ServiceWorkerRegistration
): Promise<PushSubscription | null> {
  return inTurn(async () => {
    const wanted = preferences();
    // Turned off while this call waited its turn.
    if (!wanted.calendar && !wanted.noticeboard) return null;

    let subscription = await currentSubscription(registration);
    if (!subscription || !usesCurrentServerKey(subscription)) {
      subscription = await renewSubscription(registration, subscription);
    }
    if (!subscription) return null;

    let result = await syncNow(subscription);
    if (result === "expired") {
      subscription = await renewSubscription(registration, subscription);
      if (!subscription) return null;
      result = await syncNow(subscription);
    }
    return result === "failed" ? null : subscription;
  });
}

export function disablePushOnDevice(registration: ServiceWorkerRegistration | null): Promise<void> {
  return inTurn(async () => {
    if (!registration) return;

    const subscription = await currentSubscription(registration);
    const last = await readSyncState();
    const endpoint = subscription?.endpoint || last?.endpoint;

    if (subscription) {
      try {
        await subscription.unsubscribe();
      } catch {
        // ignore
      }
    }

    if (!endpoint) return;

    try {
      const response = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint, deviceId: await getDeviceId() }),
      });
      if (response.ok) {
        await writeSyncState(null);
      }
    } catch {
      // ignore
    }
  });
}

export function keepDevicePushSubscribed(disabledKey: string): boolean {
  return PUSH_FEATURE_KEYS.some(
    (key) => key !== disabledKey && window.localStorage.getItem(key) === "enabled"
  );
}
