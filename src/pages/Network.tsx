import { useCallback, useEffect, useState } from "react";
import Chart from "../components/Chart";
import WifiCard from "../components/WifiCard";
import DropsCard from "../components/DropsCard";
import type { Drop } from "../hooks/useDrops";
import type { Readings } from "../hooks/useReadings";
import { call, type Port } from "../lib/api";

export default function Network({ readings, drops, downSince }: { readings: Readings; drops: Drop[]; downSince: number | null }) {
  const [ports, setPorts] = useState<Port[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    call<Port[]>("ports")
      .then((p) => {
        setPorts(p);
        setError("");
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(refresh, [refresh]);

  const { latency } = readings;
  const ok = latency.filter((x): x is number => x !== null);
  const failed = latency.length - ok.length;
  const q = query.trim().toLowerCase();
  const rows = ports.filter((p) => !q || p.process.toLowerCase().includes(q) || String(p.port) === q || p.remote.includes(q));

  // connections to other machines, grouped by program
  const online = new Map<string, number>();
  for (const p of ports) {
    if (p.remote === "listening" || p.remote.startsWith("127.") || p.remote.startsWith("[::1]")) continue;
    online.set(p.process, (online.get(p.process) ?? 0) + 1);
  }
  const busiest = [...online].sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <>
      <section className="card">
        <h2>connection test</h2>
        <Chart values={latency} label="response time over the last 3 minutes" />
        <p className="muted">
          {ok.length
            ? `fastest ${Math.min(...ok)} ms, average ${Math.round(ok.reduce((a, b) => a + b, 0) / ok.length)} ms, slowest ${Math.max(...ok)} ms. `
            : ""}
          {failed} of {latency.length} tests failed. each test opens a connection to 1.1.1.1
        </p>
      </section>

      <DropsCard drops={drops} downSince={downSince} />

      <WifiCard />

      {busiest.length > 0 && (
        <section className="card">
          <h2>programs using your internet</h2>
          {busiest.map(([name, count]) => (
            <div className="drive wide" key={name}>
              <span>{name}</span>
              <div className="track">
                <div className="bar" style={{ width: `${(count / busiest[0][1]) * 100}%` }} />
              </div>
              <span className="muted">
                {count} connection{count === 1 ? "" : "s"}
              </span>
            </div>
          ))}
          <p className="muted">counts open connections, not how much data each one moves</p>
        </section>
      )}

      <div className="toolbar">
        <input type="search" placeholder="search program, port or address" aria-label="search ports" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button onClick={refresh}>refresh</button>
        <span className="muted">{rows.length} ports and connections</span>
      </div>
      {error && <p role="alert">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>program</th>
            <th className="num">port</th>
            <th>type</th>
            <th>connected to</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={`${p.protocol}-${p.address}-${p.port}-${p.remote}-${i}`}>
              <td>
                {p.process} <span className="muted">({p.pid})</span>
              </td>
              <td className="num">{p.port}</td>
              <td className="muted">{p.protocol}</td>
              <td>{p.remote === "listening" ? <span className="muted">waiting for connections on {p.address}</span> : p.remote}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
