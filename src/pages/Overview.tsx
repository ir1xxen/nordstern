import Chart from "../components/Chart";
import SlowCheck from "../components/SlowCheck";
import SortableCards from "../components/SortableCards";
import type { Readings } from "../hooks/useReadings";
import PlayCheck from "../components/PlayCheck";
import type { Drop } from "../hooks/useDrops";
import { call, type Checkup } from "../lib/api";
import { findings } from "../lib/health";
import { verdict, type Fix } from "../lib/verdict";
import { bytes, duration, rate } from "../lib/format";
import { forecast } from "../lib/space";
import RecapCard from "../components/RecapCard";
import type { Recap } from "../hooks/useWatch";

type Props = { readings: Readings; checkup: Checkup; drops: Drop[]; go: (page: "health" | "processes" | "network" | "storage") => void; shrink: () => void; recap: Recap | null };

export default function Overview({ readings, checkup, drops, go, shrink, recap }: Props) {
  const { sample, cpu, memory, down, latency } = readings;
  if (!sample) return <p className="muted">reading your system…</p>;

  const problems = verdict(findings(sample, cpu, latency), checkup, drops);
  const apply = (fix: Fix) => ("page" in fix ? go(fix.page) : void call("open_settings", { page: fix.settings }).catch(() => {}));
  const last = latency[latency.length - 1];

  return (
    <>
      <SortableCards
        items={[
          {
            id: "cpu",
            body: (
              <>
                <h2>processor</h2>
                <p className="big">{sample.cpu.toFixed(0)}%</p>
                <Chart values={cpu} max={100} label="processor use over the last 3 minutes" />
              </>
            ),
          },
          {
            id: "memory",
            body: (
              <>
                <h2>memory</h2>
                <p className="big">{((sample.memoryUsed / sample.memoryTotal) * 100).toFixed(0)}%</p>
                <Chart values={memory} max={100} label="memory use over the last 3 minutes" />
                <p className="muted">
                  {bytes(sample.memoryUsed)} of {bytes(sample.memoryTotal)}
                </p>
              </>
            ),
          },
          {
            id: "down",
            body: (
              <>
                <h2>download</h2>
                <p className="big">{rate(sample.down)}</p>
                <Chart values={down} label="download speed over the last 3 minutes" />
                <p className="muted">upload {rate(sample.up)}</p>
              </>
            ),
          },
          {
            id: "ping",
            body: (
              <>
                <h2>response time</h2>
                <p className="big">{last === undefined ? "…" : last === null ? "failed" : `${last} ms`}</p>
                <Chart values={latency} label="response time over the last 3 minutes" />
              </>
            ),
          },
        ]}
      />

      <RecapCard recap={recap} />
      <SlowCheck readings={readings} />
      <PlayCheck readings={readings} checkup={checkup} />

      <div className="toolbar">
        <button onClick={shrink}>small view</button>
        <span className="muted">shrinks the window to just the numbers</span>
      </div>

      {problems.length === 0 ? (
        <div className="notice good">nothing needs your attention right now</div>
      ) : (
        problems.map((p) => (
          <div className="notice warn" key={p.id}>
            <div>
              <strong>{p.title}</strong>
              <div className="muted">{p.detail}</div>
            </div>
            <button onClick={() => apply(p.fix)}>{p.button}</button>
          </div>
        ))
      )}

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
              {forecast(d) && `, ${forecast(d)}`}
            </span>
          </div>
        ))}
      </section>
      <p className="muted">windows has been running for {duration(sample.uptime)}</p>
    </>
  );
}
