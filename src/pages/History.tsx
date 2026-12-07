import { useState } from "react";
import Chart from "../components/Chart";
import type { Minute } from "../hooks/useHistory";

const RANGES = [
  { label: "1 hour", minutes: 60 },
  { label: "6 hours", minutes: 360 },
  { label: "24 hours", minutes: 1440 },
];

/** Places points on a fixed timeline, leaving gaps for when the app wasn't running. */
function timeline(history: Minute[], minutes: number, value: (m: Minute) => number | null): (number | null)[] {
  const out: (number | null)[] = Array(minutes).fill(null);
  const now = Date.now();
  for (const m of history) {
    const i = minutes - 1 - Math.floor((now - m.at) / 60_000);
    if (i >= 0 && i < minutes) out[i] = value(m);
  }
  return out;
}

export default function History({ history }: { history: Minute[] }) {
  const [minutes, setMinutes] = useState(60);
  const series: { title: string; unit: string; max?: number; value: (m: Minute) => number | null }[] = [
    { title: "processor", unit: "%", max: 100, value: (m) => m.cpu },
    { title: "memory", unit: "%", max: 100, value: (m) => m.memory },
    { title: "graphics temperature", unit: "°C", max: 110, value: (m) => m.gpu },
    { title: "response time", unit: " ms", value: (m) => m.ping },
  ];

  return (
    <>
      <div className="toolbar" role="radiogroup" aria-label="time range">
        {RANGES.map((r) => (
          <button key={r.minutes} role="radio" aria-checked={minutes === r.minutes} className={minutes === r.minutes ? "primary" : ""} onClick={() => setMinutes(r.minutes)}>
            {r.label}
          </button>
        ))}
      </div>
      <p className="muted">one point a minute, only while the app is running. turn on "keep running by the clock" in settings to record all day</p>
      {series.map((s) => {
        const values = timeline(history, minutes, s.value);
        const real = values.filter((v): v is number => v !== null);
        if (s.title === "Graphics temperature" && history.length > 0 && history.every((m) => m.gpu === null)) return null;
        return (
          <section className="card" key={s.title}>
            <h2>{s.title}</h2>
            {real.length > 1 ? (
              <>
                <Chart values={values} max={s.max} slots={minutes} label={`${s.title} over time`} />
                <p className="muted">
                  highest {Math.round(Math.max(...real))}
                  {s.unit}, average {Math.round(real.reduce((a, b) => a + b, 0) / real.length)}
                  {s.unit}
                </p>
              </>
            ) : (
              <p className="muted">collecting. check back in a few minutes</p>
            )}
          </section>
        );
      })}
    </>
  );
}
