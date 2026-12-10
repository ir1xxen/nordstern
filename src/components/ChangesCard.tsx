import { useEffect, useState } from "react";
import { call, type Change, type StartupItem } from "../lib/api";

const KEY = "nova.startup";
const DAYS = 14 * 24 * 60 * 60 * 1000;

/** Windows keeps no date for startup entries, so remember when each one was first seen. */
async function newStartup(): Promise<Change[]> {
  const items = await call<StartupItem[]>("startup_items");
  let seen: Record<string, number> | null = null;
  try {
    seen = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    /* start over */
  }
  const next: Record<string, number> = {};
  // everything present the first time counts as old
  for (const i of items) next[`${i.source}:${i.name}`] = seen ? (seen[`${i.source}:${i.name}`] ?? Date.now()) : 0;
  localStorage.setItem(KEY, JSON.stringify(next));
  return items
    .map((i) => ({ at: next[`${i.source}:${i.name}`], kind: "startup entry", name: i.name }))
    .filter((c) => Date.now() - c.at < DAYS);
}

export default function ChangesCard({ changes }: { changes: Change[] | null }) {
  const [startup, setStartup] = useState<Change[]>([]);
  useEffect(() => {
    newStartup().then(setStartup).catch(() => {});
  }, [changes]);

  // older ones are only there for the blue screen list
  const all = [...(changes ?? []).filter((c) => Date.now() - c.at < DAYS), ...startup].sort((a, b) => b.at - a.at);

  return (
    <section className="card">
      <h2>what changed in the last 14 days</h2>
      {!changes && <p className="muted">not checked yet</p>}
      {changes && all.length === 0 && <p className="muted">nothing new</p>}
      {all.length > 0 && (
        <table>
          <tbody>
            {all.slice(0, 30).map((c, i) => (
              <tr key={i}>
                <td>{c.name}</td>
                <td className="muted">{c.kind}</td>
                <td className="num muted">{new Date(c.at).toLocaleDateString([], { dateStyle: "medium" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">drivers show up again when a program reinstalls them. startup entries are noticed from now on</p>
    </section>
  );
}
