import { useEffect, useState } from "react";
import { call, type InstalledApp } from "../lib/api";
import { bytes } from "../lib/format";

export default function Apps({ find }: { find?: string }) {
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [query, setQuery] = useState("");
  // filled in when picked from ctrl+k
  useEffect(() => {
    if (find !== undefined) setQuery(find);
  }, [find]);
  const [error, setError] = useState("");

  useEffect(() => {
    call<InstalledApp[]>("installed_apps")
      .then(setApps)
      .catch((e) => setError(String(e)));
  }, []);

  const q = query.trim().toLowerCase();
  const rows = (apps ?? []).filter((a) => !q || a.name.toLowerCase().includes(q) || a.publisher.toLowerCase().includes(q));

  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder="search apps" aria-label="search apps" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button onClick={() => call("open_uninstall_settings").catch((e) => setError(String(e)))}>uninstall in windows</button>
        <span className="muted">{rows.length} apps</span>
      </div>
      <p className="muted">biggest first. sizes come from each installer, so some are missing or rough. store apps aren't listed</p>
      {error && <p role="alert">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>name</th>
            <th>publisher</th>
            <th className="num">size</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.name}>
              <td>{a.name}</td>
              <td className="muted">{a.publisher}</td>
              <td className="num">{a.size ? bytes(a.size) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
