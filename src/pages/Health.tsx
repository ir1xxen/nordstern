import { useCallback, useEffect, useState } from "react";
import { call, type Checkup } from "../lib/api";
import { status } from "../lib/report";

const when = (at: number) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export default function Health() {
  const [data, setData] = useState<Checkup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(() => {
    setBusy(true);
    call<Checkup>("checkup")
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(String(e)))
      .finally(() => setBusy(false));
  }, []);
  useEffect(run, [run]);

  return (
    <>
      <div className="toolbar">
        <button onClick={run} disabled={busy}>
          {busy ? "checking…" : "check again"}
        </button>
        <span className="muted">only looks, changes nothing</span>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && busy && <p className="muted pulse">asking windows, this can take a little while the first time</p>}

      {data && (
        <>
          {status(data).map((s) => (
            <div className={`notice ${s.ok ? "good" : "warn"}`} key={s.title}>
              <div>
                <strong>{s.title}</strong>
                {s.detail && <div className="muted">{s.detail}</div>}
              </div>
            </div>
          ))}

          <section className="card">
            <h2>drive health</h2>
            {data.drives ? (
              data.drives.map((d, i) => (
                <p key={i}>
                  {d.name} <span className="muted">{d.kind === "Unspecified" ? "" : d.kind}</span>: <strong>{d.health.toLowerCase()}</strong>
                </p>
              ))
            ) : (
              <p className="muted">windows didn't share this</p>
            )}
            <p className="muted">this is windows' own verdict. it can miss problems, so keep backups of what matters</p>
          </section>

          <section className="card">
            <h2>app crashes in the last 30 days</h2>
            {!data.crashes ? (
              <p className="muted">windows didn't share this</p>
            ) : data.crashes.length === 0 ? (
              <p className="muted">none</p>
            ) : (
              <table>
                <tbody>
                  {data.crashes.slice(0, 15).map((c, i) => (
                    <tr key={i}>
                      <td>{c.app}</td>
                      <td className="muted">{c.froze ? "froze" : "crashed"}</td>
                      <td className="num muted">{when(c.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </>
  );
}
