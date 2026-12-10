import { useEffect, useRef, useState } from "react";
import { call } from "../lib/api";
import { noteSpace } from "../lib/space";
import type { Drop } from "./useDrops";
import type { Readings } from "./useReadings";

export interface Recap {
  at: number;
  minutes: number;
  gpu: number;
  cpu: number;
  memory: number;
  ping: number;
  drops: number;
}

const KEY = "nova.recap";
const EVERY = 10_000;
const HOT = 90;

function load(): Recap | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

/** Every 10 s: warns about heat, sums up full screen sessions and notes drive space. */
export function useWatch(readings: Readings, drops: Drop[], alerts: boolean) {
  const [recap, setRecap] = useState(load);
  const latest = useRef({ readings, drops, alerts });
  latest.current = { readings, drops, alerts };

  useEffect(() => {
    let hot = 0;
    let warned = 0;
    let away = 0;
    let session: (Omit<Recap, "minutes" | "drops"> & { last: number }) | null = null;

    const tick = async () => {
      const { readings, drops, alerts } = latest.current;
      const { sample, latency } = readings;
      if (!sample) return;
      noteSpace(sample.disks);
      const gpus = await call<{ celsius: number }[]>("gpu_temps").catch(() => []);
      const gpu = Math.max(0, ...(gpus ?? []).map((g) => g.celsius));

      hot = gpu >= HOT ? hot + 1 : 0;
      if (alerts && hot >= 6 && Date.now() - warned > 3_600_000) {
        warned = Date.now();
        call("notify", { title: `your graphics card is at ${Math.round(gpu)} °C`, body: "it has been that hot for a minute, check the fans and airflow" }).catch(() => {});
      }

      const full = await call<boolean>("fullscreen").catch(() => false);
      if (full) {
        away = 0;
        session ??= { at: Date.now(), last: Date.now(), gpu: 0, cpu: 0, memory: 0, ping: 0 };
        session.last = Date.now();
        session.gpu = Math.max(session.gpu, gpu);
        session.cpu = Math.max(session.cpu, sample.cpu);
        session.memory = Math.max(session.memory, (sample.memoryUsed / sample.memoryTotal) * 100);
        session.ping = Math.max(session.ping, ...latency.slice(-5).map((x) => x ?? 0));
      } else if (session && ++away >= 6) {
        // a minute of grace, so tabbing out does not end it
        const { last, ...s } = session;
        session = null;
        const minutes = Math.round((last - s.at) / 60_000);
        if (minutes < 10) return;
        const done = { ...s, minutes, drops: drops.filter((d) => d.at >= s.at && d.at <= last).length };
        localStorage.setItem(KEY, JSON.stringify(done));
        setRecap(done);
      }
    };
    const timer = setInterval(tick, EVERY);
    return () => clearInterval(timer);
  }, []);

  return recap;
}
