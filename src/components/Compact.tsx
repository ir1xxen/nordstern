import { useEffect, useState } from "react";
import type { Readings } from "../hooks/useReadings";
import { call } from "../lib/api";
import { bytes, rate } from "../lib/format";
import { ITEMS, ZOOM, type Item, type Small } from "../lib/small";

/** The small view: only the numbers you picked. Drag it anywhere by its background. */
export default function Compact({ readings, small, leave }: { readings: Readings; small: Small; leave: () => void }) {
  const [gpu, setGpu] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const read = () => {
      setNow(new Date());
      call<{ celsius: number }[]>("gpu_temps")
        .then((g) => setGpu(g.length ? Math.max(...g.map((x) => x.celsius)) : null))
        .catch(() => {});
    };
    read();
    const timer = setInterval(read, 3000);
    return () => clearInterval(timer);
  }, []);

  const { sample, latency } = readings;
  const ping = latency[latency.length - 1];
  const value: Record<Item, string> = {
    cpu: sample ? `${sample.cpu.toFixed(0)}%` : "…",
    memory: sample ? `${((sample.memoryUsed / sample.memoryTotal) * 100).toFixed(0)}%` : "…",
    used: sample ? bytes(sample.memoryUsed) : "…",
    gpu: gpu === null ? "–" : `${Math.round(gpu)}°C`,
    ping: ping === undefined ? "…" : ping === null ? "failed" : `${ping} ms`,
    down: sample ? rate(sample.down) : "…",
    up: sample ? rate(sample.up) : "…",
    clock: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
  const color = small.color === "accent" ? "var(--accent)" : small.color === "custom" ? small.custom : "var(--text)";

  return (
    <div className={`compact ${small.layout}`} style={{ zoom: ZOOM[small.size] }} data-tauri-drag-region>
      <div className="tiles" data-tauri-drag-region>
        {small.items.map((id) => (
          <div className="tile" key={id}>
            <span className="muted">{ITEMS[id]}</span>
            <strong style={{ color }}>{value[id]}</strong>
          </div>
        ))}
      </div>
      <button className="expand" onClick={leave} title="full view (esc)" aria-label="full view">
        {small.layout === "bar" ? "⤢" : "full view"}
      </button>
    </div>
  );
}
