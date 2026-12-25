"use client";

import { useSyncExternalStore } from "react";
import { nairobiDateKey } from "@/lib/calendarPushSchedule";

const subscribe = () => () => {};
const currentYear = () => nairobiDateKey().slice(0, 4);

/**
 * The current year in Nairobi. Most pages are built once per release, so the
 * year in their HTML goes stale on 1 January; the browser corrects it on load.
 */
export default function CopyrightYear({ renderedYear }: { renderedYear: string }) {
  return <>{useSyncExternalStore(subscribe, currentYear, () => renderedYear)}</>;
}
