import { describe, expect, it } from "vitest";
import { needsPushSync, previousEndpointFor, PUSH_RESYNC_INTERVAL_MS, wasRemovedAsExpired } from "./pushSyncPolicy";

const now = Date.parse("2026-11-07T12:00:00.000Z");
const current = { endpoint: "https://fcm.googleapis.com/fcm/send/a", calendar: true, noticeboard: false };
const synced = { ...current, syncedAt: now - 60_000 };

describe("needsPushSync", () => {
  it("syncs a device that never synced", () => {
    expect(needsPushSync(null, current, now)).toBe(true);
  });

  it("does not sync again on every page view", () => {
    expect(needsPushSync(synced, current, now)).toBe(false);
  });

  it("syncs when the browser renewed the subscription", () => {
    expect(needsPushSync(synced, { ...current, endpoint: "https://fcm.googleapis.com/fcm/send/b" }, now)).toBe(true);
  });

  it("syncs when reminder choices change", () => {
    expect(needsPushSync(synced, { ...current, noticeboard: true }, now)).toBe(true);
  });

  it("syncs once a day as a heartbeat, and after the clock moves back", () => {
    expect(needsPushSync({ ...synced, syncedAt: now - PUSH_RESYNC_INTERVAL_MS }, current, now)).toBe(true);
    expect(needsPushSync({ ...synced, syncedAt: now + 60_000 }, current, now)).toBe(true);
  });

  it("never saves a device with every option off", () => {
    const off = { ...current, calendar: false, noticeboard: false };
    expect(needsPushSync(null, off, now)).toBe(false);
    expect(needsPushSync(synced, off, now)).toBe(false);
    expect(needsPushSync({ ...synced, syncedAt: now - PUSH_RESYNC_INTERVAL_MS }, off, now)).toBe(false);
  });

  it("still saves when one option stays on", () => {
    expect(needsPushSync(synced, { ...current, calendar: false, noticeboard: true }, now)).toBe(true);
  });
});

describe("wasRemovedAsExpired", () => {
  it("is true only when the server lost a subscription this device had saved", () => {
    expect(wasRemovedAsExpired(synced, current.endpoint, true)).toBe(true);
    expect(wasRemovedAsExpired(synced, current.endpoint, false)).toBe(false);
    expect(wasRemovedAsExpired(null, current.endpoint, true)).toBe(false);
    expect(wasRemovedAsExpired(synced, "https://fcm.googleapis.com/fcm/send/b", true)).toBe(false);
  });
});

describe("previousEndpointFor", () => {
  it("names the endpoint being replaced only when it changed", () => {
    expect(previousEndpointFor(synced, "https://fcm.googleapis.com/fcm/send/b")).toBe(current.endpoint);
    expect(previousEndpointFor(synced, current.endpoint)).toBeUndefined();
    expect(previousEndpointFor(null, current.endpoint)).toBeUndefined();
  });
});
