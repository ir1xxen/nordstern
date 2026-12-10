import type { CheckupState } from "../hooks/useCheckup";
import ChangesCard from "../components/ChangesCard";
import { explain } from "../lib/bluescreen";
import { status } from "../lib/report";

const when = (at: number) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export default function Health({ checkup }: { checkup: CheckupState }) {
  const { data, at, busy, error, run } = checkup;
  const unknown = busy ? "checking…" : "windows didn't share this";

  return (
    <>
      <div className="toolbar">
        <button onClick={run} disabled={busy}>
          {busy ? "checking…" : "check again"}
        </button>
        <span className="muted">only looks, changes nothing{at ? `. last checked ${when(at)}` : ""}</span>
      </div>
      {error && <p role="alert">{error}</p>}

          {status(data).map((s) => (
            <div className={`notice ${s.ok ? "good" : "warn"}`} key={s.title}>
              <div>
                <strong>{s.title}</strong>
                {s.detail && <div className="muted">{s.detail}</div>}
              </div>
            </div>
          ))}

          {!!data.bluescreens?.length && (
            <section className="card">
              <h2>why the blue screens</h2>
              {data.bluescreens.slice(0, 5).map((b) => {
                const { name, hint } = explain(b.code);
                // installs are dated by day, so look a few days back
                const before = (data.changes ?? []).filter((c) => c.at <= b.at && b.at - c.at < 3 * 86_400_000).sort((x, y) => y.at - x.at);
                return (
                  <p key={b.at}>
                    <strong>{name}</strong> <span className="muted">{when(b.at)}</span>
                    <br />
                    {hint}
                    {before.length > 0 && (
                      <>
                        <br />
                        <span className="muted">
                          installed in the 3 days before: {before.slice(0, 4).map((c) => c.name).join(", ")}
                          {before.length > 4 && ` and ${before.length - 4} more`}
                        </span>
                      </>
                    )}
                  </p>
                );
              })}
              <p className="muted">these are the usual suspects, not a certain answer</p>
            </section>
          )}

          <ChangesCard changes={data.changes} />

          <section className="card">
            <h2>drive health</h2>
            {data.drives ? (
              data.drives.map((d, i) => (
                <p key={i}>
                  {d.name} <span className="muted">{d.kind === "Unspecified" ? "" : d.kind}</span>: <strong>{d.health.toLowerCase()}</strong>
                </p>
              ))
            ) : (
              <p className="muted">{unknown}</p>
            )}
            <p className="muted">this is windows' own verdict. it can miss problems, so keep backups of what matters</p>
          </section>

          <section className="card">
            <h2>app crashes in the last 30 days</h2>
            {!data.crashes ? (
              <p className="muted">{unknown}</p>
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
  );
}
