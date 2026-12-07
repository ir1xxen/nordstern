import { useEffect, useState } from "react";
import { call, type Sample } from "../lib/api";

const KEEP = 90; // 3 minutes at one reading every 2 s

export interface Readings {
  sample: Sample | null;
  cpu: number[];
  memory: number[];
  down: number[];
  up: number[];
  latency: (number | null)[];
  error: string | null;
}

const EMPTY: Readings = { sample: null, cpu: [], memory: [], down: [], up: [], latency: [], error: null };
const push = <T,>(xs: T[], x: T) => [...xs, x].slice(-KEEP);

/** Polls the system every 2 s. Each loop waits for its reply, so slow calls never pile up. */
export function useReadings(): Readings {
  const [state, setState] = useState<Readings>(EMPTY);

  useEffect(() => {
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const loop = (slot: number, work: () => Promise<void>) => {
      const run = async () => {
        try {
          await work();
        } catch (e) {
          setState((s) => ({ ...s, error: String(e) }));
        }
        if (!stopped) timers[slot] = setTimeout(run, 2000);
      };
      run();
    };

    loop(0, async () => {
      const sample = await call<Sample>("sample");
      if (stopped) return;
      setState((s) => ({
        ...s,
        sample,
        error: null,
        cpu: push(s.cpu, sample.cpu),
        memory: push(s.memory, (sample.memoryUsed / sample.memoryTotal) * 100),
        down: push(s.down, sample.down),
        up: push(s.up, sample.up),
      }));
    });
    loop(1, async () => {
      const ms = await call<number | null>("latency");
      if (!stopped) setState((s) => ({ ...s, latency: push(s.latency, ms) }));
    });

    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  return state;
}
