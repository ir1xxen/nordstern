import Chart from "../components/Chart";
import SlowCheck from "../components/SlowCheck";
import type { Readings } from "../hooks/useReadings";
import { findings, type Finding } from "../lib/health";
import { bytes, duration, rate } from "../lib/format";

export default function Overview({ readings, go }: { readings: Readings; go: (page: Finding["page"]) => void }) {
  const { sample, cpu, memory, down, latency } = readings;
  if (!sample) return <p className="muted">reading your system…</p>;

  const problems = findings(sample, cpu, latency);
  const last = latency[latency.length - 1];

  return (
    <>
      {problems.length === 0 ? (
        <div className="notice good">nothing needs your attention right now</div>
      ) : (
        problems.map((p) => (
          <div className="notice warn" key={p.id}>
            <div>
              <strong>{p.title}</strong>
              <div className="muted">{p.detail}</div>
            </div>
            <button onClick={() => go(p.page)}>look</button>
          </div>
        ))
      )}

      <SlowCheck readings={readings} />

      <div className="cards">
        <section className="card">
          <h2>processor</h2>
          <p className="big">{sample.cpu.toFixed(0)}%</p>
          <Chart values={cpu} max={100} label="processor use over the last 3 minutes" />
        </section>
        <section className="card">
          <h2>memory</h2>
          <p className="big">{((sample.memoryUsed / sample.memoryTotal) * 100).toFixed(0)}%</p>
          <Chart values={memory} max={100} label="memory use over the last 3 minutes" />
          <p className="muted">
            {bytes(sample.memoryUsed)} of {bytes(sample.memoryTotal)}
          </p>
        </section>
        <section className="card">
          <h2>download</h2>
          <p className="big">{rate(sample.down)}</p>
          <Chart values={down} label="download speed over the last 3 minutes" />
          <p className="muted">upload {rate(sample.up)}</p>
        </section>
        <section className="card">
          <h2>response time</h2>
          <p className="big">{last === undefined ? "…" : last === null ? "failed" : `${last} ms`}</p>
          <Chart values={latency} label="response time over the last 3 minutes" />
        </section>
      </div>

      <section className="card">
        <h2>drives</h2>
        {sample.disks.map((d) => (
          <div className="drive" key={d.mount}>
            <span>{d.mount}</span>
            <div className="track" role="meter" aria-label={`space used on ${d.mount}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((1 - d.free / d.total) * 100)}>
              <div className="bar" style={{ width: `${(1 - d.free / d.total) * 100}%` }} />
            </div>
            <span className="muted">
              {bytes(d.free)} free of {bytes(d.total)}
            </span>
          </div>
        ))}
      </section>
      <p className="muted">windows has been running for {duration(sample.uptime)}</p>
    </>
  );
}
