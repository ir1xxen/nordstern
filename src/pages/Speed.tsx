import { useEffect, useState } from "react";
import PingCard from "../components/PingCard";
import { call } from "../lib/api";

interface Result {
  at: number;
  down: number;
  up: number;
}

const KEY = "nova.speed";
const load = (): Result[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const mbps = (n: number) => (n >= 100 ? n.toFixed(0) : n.toFixed(1));

/** asked goes up each time the tray menu wants a test */
export default function Speed({ asked }: { asked: number }) {
  const [history, setHistory] = useState<Result[]>(load);
  const [step, setStep] = useState<"down" | "up" | null>(null);
  const [down, setDown] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [cooling, setCooling] = useState(false);

  const run = async () => {
    setError("");
    setDown(null);
    try {
      setStep("down");
      const d = await call<number>("speed_down");
      setDown(d);
      setStep("up");
      const u = await call<number>("speed_up");
      const next = [{ at: Date.now(), down: d, up: u }, ...load()].slice(0, 30);
      setHistory(next);
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {
      setError(
        String(e).includes("429")
          ? "the test server is limiting how often you can test. try again later. your internet is fine"
          : `the test failed: ${e}`,
      );
    } finally {
      setStep(null);
      // back to back runs are what trips the server's limit
      setCooling(true);
      setTimeout(() => setCooling(false), 60_000);
    }
  };

  useEffect(() => {
    if (asked && !step && !cooling) run();
  }, [asked]);

  const last = history[0];
  const shownDown = step ? down : last?.down;
  const shownUp = step ? null : last?.up;
  const best = Math.max(1, ...history.map((r) => r.down));

  return (
    <>
      <div className="cards">
        <section className="card">
          <h2>download</h2>
          <p className="big">{step === "down" ? <span className="pulse">testing…</span> : shownDown ? `${mbps(shownDown)} Mbps` : "–"}</p>
        </section>
        <section className="card">
          <h2>upload</h2>
          <p className="big">{step === "up" ? <span className="pulse">testing…</span> : shownUp ? `${mbps(shownUp)} Mbps` : "–"}</p>
        </section>
      </div>
      <div className="toolbar">
        <button className="primary" onClick={run} disabled={step !== null || cooling}>
          {step ? "testing" : cooling ? "wait a minute" : "start test"}
        </button>
        <span className="muted">takes about 10 seconds. a fast connection can use over 1 GB, so skip it on mobile data</span>
      </div>
      {error && <p role="alert">{error}</p>}

      <PingCard />

      {history.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>when</th>
              <th className="num">download</th>
              <th className="num">upload</th>
              <th className="share">compared to your best</th>
            </tr>
          </thead>
          <tbody>
            {history.map((r) => (
              <tr key={r.at}>
                <td>{new Date(r.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                <td className="num">{mbps(r.down)} Mbps</td>
                <td className="num">{mbps(r.up)} Mbps</td>
                <td className="share">
                  <div className="bar" style={{ width: `${(r.down / best) * 100}%` }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
