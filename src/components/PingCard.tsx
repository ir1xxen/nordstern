import { useState } from "react";
import { call } from "../lib/api";

const REGIONS = [
  ["eu-central-1", "Europe (Frankfurt)"],
  ["eu-west-2", "UK (London)"],
  ["us-east-1", "US East (Virginia)"],
  ["us-west-2", "US West (Oregon)"],
  ["sa-east-1", "South America (São Paulo)"],
  ["ap-southeast-1", "Asia (Singapore)"],
  ["ap-northeast-1", "Japan (Tokyo)"],
  ["ap-southeast-2", "Australia (Sydney)"],
];

type Ping = { ms: number; jitter: number; failed: number } | null;

export default function PingCard() {
  const [results, setResults] = useState<Record<string, Ping>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setResults({});
    setError("");
    try {
      // one at a time so they don't disturb each other's timing
      for (const [id] of REGIONS) {
        const ping = await call<Ping>("ping_region", { region: id });
        setResults((r) => ({ ...r, [id]: ping }));
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>ping for games</h2>
      <div className="toolbar">
        <button onClick={run} disabled={busy}>
          {busy ? "testing…" : "test ping"}
        </button>
        <span className="muted">lower is better. jitter is how much it jumps around. your game's own servers may differ</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <table>
        <tbody>
          {REGIONS.map(([id, name]) => {
            const p = results[id];
            return (
              <tr key={id}>
                <td>{name}</td>
                <td className="num">{p ? `${p.ms} ms` : p === null ? "unreachable" : "–"}</td>
                <td className="num muted">{p ? `jitter ${p.jitter} ms${p.failed ? `, ${p.failed} failed` : ""}` : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
