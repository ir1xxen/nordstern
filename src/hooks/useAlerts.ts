import { useEffect, useRef } from "react";
import { call } from "../lib/api";
import { findings } from "../lib/health";
import type { Readings } from "./useReadings";

const QUIET = 60 * 60 * 1000;

/** Windows notification for a full drive or full memory, at most once an hour each. */
export function useAlerts(readings: Readings, enabled: boolean) {
  const sent = useRef(new Map<string, number>());
  useEffect(() => {
    const { sample, cpu, latency } = readings;
    if (!enabled || !sample) return;
    for (const f of findings(sample, cpu, latency)) {
      if (f.id !== "memory" && !f.id.startsWith("disk-")) continue;
      if (Date.now() - (sent.current.get(f.id) ?? 0) < QUIET) continue;
      sent.current.set(f.id, Date.now());
      call("notify", { title: f.title, body: f.detail }).catch(() => {});
    }
  }, [readings, enabled]);
}
