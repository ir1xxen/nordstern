import { useEffect, useRef, useState } from "react";
import type { Readings } from "../hooks/useReadings";
import type { Sample } from "../lib/api";
import { diagnose, type Verdict } from "../lib/diagnose";

const NEEDED = 30; // one reading every 2 s, so about a minute

/** Watches for a minute, then says what is most likely slowing things down. */
export default function SlowCheck({ readings }: { readings: Readings }) {
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState<Verdict[] | null>(null);
  const samples = useRef<Sample[]>([]);
  const pings = useRef<(number | null)[]>([]);
  const seenLatency = useRef(readings.latency);

  useEffect(() => {
    if (!running || !readings.sample || samples.current.includes(readings.sample)) return;
    samples.current.push(readings.sample);
    setCount(samples.current.length);
    if (samples.current.length >= NEEDED) {
      setResult(diagnose(samples.current, pings.current));
      setRunning(false);
    }
  }, [running, readings.sample]);

  useEffect(() => {
    if (readings.latency === seenLatency.current) return;
    seenLatency.current = readings.latency;
    if (running && readings.latency.length) pings.current.push(readings.latency[readings.latency.length - 1]);
  }, [running, readings.latency]);

  const start = () => {
    samples.current = [];
    pings.current = [];
    setCount(0);
    setResult(null);
    setRunning(true);
  };

  return (
    <section className="card">
      <div className="toolbar">
        <button className="primary" onClick={running ? () => setRunning(false) : start}>
          {running ? "stop" : "why is it slow?"}
        </button>
        <span className="muted">
          {running ? "watching. keep doing whatever feels slow" : "watches for a minute, then tells you the likely cause"}
        </span>
      </div>
      {running && (
        <div className="track gap">
          <div className="bar" style={{ width: `${(count / NEEDED) * 100}%` }} />
        </div>
      )}
      {result && result.length === 0 && (
        <p className="gap">
          nothing stood out in that minute. if it still feels slow, run it again while it's happening
        </p>
      )}
      {result?.map((v) => (
        <div className="gap" key={v.title}>
          <strong>{v.title}</strong>
          <div className="muted">{v.detail}</div>
        </div>
      ))}
    </section>
  );
}
