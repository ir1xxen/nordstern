import Chart from "../components/Chart";
import type { Readings } from "../hooks/useReadings";
import { findings, type Finding } from "../lib/health";
import { bytes, duration, rate } from "../lib/format";

export default function Overview({ readings, go }: { readings: Readings; go: (page: Finding["page"]) => void }) {
  const { sample, cpu, memory, down, latency } = readings;
  if (!sample) return <p className="muted">Reading your system…</p>;

  const problems = findings(sample, cpu, latency);
  const last = latency[latency.length - 1];

  return (
    <>
      {problems.length === 0 ? (
        <div className="notice good">Nothing needs your attention right now.</div>
      ) : (
        problems.map((p) => (
          <div className="notice warn" key={p.id}>
            <div>
              <strong>{p.title}</strong>
              <div className="muted">{p.detail}</div>
            </div>
            <button onClick={() => go(p.page)}>Look</button>
          </div>
        ))
      )}

      <div className="cards">
        <section className="card">
          <h2>Processor</h2>
          <p className="big">{sample.cpu.toFixed(0)}%</p>
          <Chart values={cpu} max={100} label="Processor use over the last 3 minutes" />
        </section>
        <section className="card">
          <h2>Memory</h2>
          <p className="big">{((sample.memoryUsed / sample.memoryTotal) * 100).toFixed(0)}%</p>
          <Chart values={memory} max={100} label="Memory use over the last 3 minutes" />
          <p className="muted">
            {bytes(sample.memoryUsed)} of {bytes(sample.memoryTotal)}
          </p>
        </section>
        <section className="card">
          <h2>Download</h2>
          <p className="big">{rate(sample.down)}</p>
          <Chart values={down} label="Download speed over the last 3 minutes" />
          <p className="muted">Upload {rate(sample.up)}</p>
        </section>
        <section className="card">
          <h2>Response time</h2>
          <p className="big">{last === undefined ? "…" : last === null ? "Failed" : `${last} ms`}</p>
          <Chart values={latency} label="Response time over the last 3 minutes" />
        </section>
      </div>

      <section className="card">
        <h2>Drives</h2>
        {sample.disks.map((d) => (
          <div className="drive" key={d.mount}>
            <span>{d.mount}</span>
            <meter min={0} max={d.total} value={d.total - d.free} aria-label={`Space used on ${d.mount}`} />
            <span className="muted">
              {bytes(d.free)} free of {bytes(d.total)}
            </span>
          </div>
        ))}
      </section>
      <p className="muted">Windows has been running for {duration(sample.uptime)}.</p>
    </>
  );
}
