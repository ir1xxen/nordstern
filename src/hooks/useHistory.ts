import { useEffect, useRef, useState } from "react";
import { call } from "../lib/api";
import type { Readings } from "./useReadings";

export interface Minute {
  at: number;
  cpu: number;
  memory: number;
  ping: number | null;
  gpu: number | null;
}

const KEY = "nova.history";
const DAY = 24 * 60 * 60 * 1000;

function load(): Minute[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((m) => Date.now() - m.at < DAY) : [];
  } catch {
    return [];
  }
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** One averaged point per minute for the last 24 hours, kept on this PC only. */
export function useHistory(readings: Readings): Minute[] {
  const [history, setHistory] = useState(load);
  const latest = useRef(readings);
  latest.current = readings;

  useEffect(() => {
    const timer = setInterval(async () => {
      const { cpu, memory, latency } = latest.current;
      if (cpu.length === 0) return;
      const pings = latency.slice(-30).filter((x): x is number => x !== null);
      const gpus = await call<{ celsius: number }[]>("gpu_temps").catch(() => []);
      const point: Minute = {
        at: Date.now(),
        cpu: Math.round(avg(cpu.slice(-30))),
        memory: Math.round(avg(memory.slice(-30))),
        ping: pings.length ? Math.round(avg(pings)) : null,
        gpu: gpus.length ? Math.round(Math.max(...gpus.map((g) => g.celsius))) : null,
      };
      setHistory((h) => {
        const next = [...h.filter((m) => point.at - m.at < DAY), point];
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable */
        }
        return next;
      });
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  return history;
}
