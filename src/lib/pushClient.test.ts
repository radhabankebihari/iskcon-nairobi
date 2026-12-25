import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PushSyncState } from "@/lib/pushSyncPolicy";

const DAY = 24 * 60 * 60 * 1000;
const url = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`;

const device = vi.hoisted(() => ({ sync: null as unknown }));
vi.mock("@/lib/pushDeviceStore", () => ({
  getDeviceId: async () => "3f2b8c1e-9d4a-4b7e-8f12-6a5c3d2e1b0f",
  readSyncState: async () => device.sync,
  writeSyncState: async (state: unknown) => void (device.sync = state),
}));

// The public key is read when the module loads.
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "AQID";
const settings = new Map<string, string>();
vi.stubGlobal("window", { atob, btoa, localStorage: { getItem: (key: string) => settings.get(key) ?? null } });
const { enablePushOnDevice, disablePushOnDevice, syncPushPreferences } = await import("./pushClient");

/** The browser's one subscription, and the server's rows. */
let current: string | null;
let made: number;
let rows: Set<string>;
let posts: { path: string; endpoint: string; previous?: string }[];

function subscription(endpoint: string) {
  return {
    endpoint,
    options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
    getKey: () => new Uint8Array([1]).buffer,
    unsubscribe: async () => ((current = null), true),
  };
}

const registration = {
  pushManager: {
    getSubscription: async () => (current ? subscription(current) : null),
    subscribe: async () => subscription((current = url(`new-${++made}`))),
  },
} as unknown as ServiceWorkerRegistration;

beforeEach(() => {
  current = url("old");
  made = 0;
  rows = new Set([url("old")]);
  posts = [];
  settings.clear();
  settings.set("iskcon-calendar-notifications", "enabled");
  device.sync = { endpoint: url("old"), calendar: true, noticeboard: false, syncedAt: Date.now() - DAY } satisfies PushSyncState;
  vi.stubGlobal("fetch", async (path: string, init: { body: string }) => {
    const body = JSON.parse(init.body);
    const endpoint = body.subscription?.endpoint ?? body.endpoint;
    posts.push({ path, endpoint, previous: body.previousEndpoint });
    if (path === "/api/unsubscribe") return Response.json({ ok: rows.delete(endpoint) });
    const created = !rows.has(endpoint) && !rows.has(body.previousEndpoint);
    rows.delete(body.previousEndpoint);
    rows.add(endpoint);
    return Response.json({ ok: true, created });
  });
});

describe("enablePushOnDevice", () => {
  it("keeps a subscription the server still has", async () => {
    expect((await enablePushOnDevice(registration))?.endpoint).toBe(url("old"));
    expect(posts).toHaveLength(1);
  });

  it("replaces one the reminder job removed as expired, leaving one row", async () => {
    rows.clear();
    expect((await enablePushOnDevice(registration))?.endpoint).toBe(url("new-1"));
    expect([...rows]).toEqual([url("new-1")]);
    expect(posts.at(-1)?.previous).toBe(url("old"));
  });

  it("renews once when several parts of the page ask together", async () => {
    rows.clear();
    await Promise.all([enablePushOnDevice(registration), enablePushOnDevice(registration), syncPushPreferences(registration)]);
    expect(made).toBe(1);
    expect([...rows]).toEqual([url("new-1")]);
    expect(posts).toHaveLength(2);
  });

  it("does not renew a first sign-up", async () => {
    current = null;
    rows.clear();
    device.sync = null;
    await enablePushOnDevice(registration);
    expect(made).toBe(1);
  });

  it("gives up on a browser that never answers, so later changes still run", async () => {
    vi.useFakeTimers();
    try {
      current = null;
      const stuck = { pushManager: { getSubscription: async () => null, subscribe: () => new Promise(() => {}) } };
      const first = enablePushOnDevice(stuck as unknown as ServiceWorkerRegistration);
      const second = enablePushOnDevice(registration);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(await first).toBeNull();
      expect((await second)?.endpoint).toBe(url("new-1"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not subscribe again when notifications were turned off meanwhile", async () => {
    settings.clear();
    await Promise.all([disablePushOnDevice(registration), enablePushOnDevice(registration)]);
    expect(current).toBeNull();
    expect(rows.size).toBe(0);
  });
});
