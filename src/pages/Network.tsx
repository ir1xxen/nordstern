import { useCallback, useEffect, useState } from "react";
import Chart from "../components/Chart";
import type { Readings } from "../hooks/useReadings";
import { call, type Port } from "../lib/api";

export default function Network({ readings }: { readings: Readings }) {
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

  return (
    <>
      <section className="card">
        <h2>Connection test</h2>
        <Chart values={latency} label="Response time over the last 3 minutes" />
        <p className="muted">
          {ok.length
            ? `Fastest ${Math.min(...ok)} ms, average ${Math.round(ok.reduce((a, b) => a + b, 0) / ok.length)} ms, slowest ${Math.max(...ok)} ms. `
            : ""}
          {failed} of {latency.length} tests failed. Each test opens a connection to 1.1.1.1.
        </p>
      </section>

      <div className="toolbar">
        <input type="search" placeholder="Search program, port or address" aria-label="Search ports" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button onClick={refresh}>Refresh</button>
        <span className="muted">{rows.length} ports and connections</span>
      </div>
      {error && <p role="alert">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Program</th>
            <th className="num">Port</th>
            <th>Type</th>
            <th>Connected to</th>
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
