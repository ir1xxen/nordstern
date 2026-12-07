import { useEffect, useState } from "react";
import { call, type Sample, type Scan } from "../lib/api";
import { bytes } from "../lib/format";

const parentOf = (path: string) => {
  const trimmed = path.replace(/[\\/]+$/, "");
  const cut = Math.max(trimmed.lastIndexOf("\\"), trimmed.lastIndexOf("/"));
  if (cut < 0) return null;
  const parent = trimmed.slice(0, cut);
  return /^[A-Za-z]:$/.test(parent) ? `${parent}\\` : parent || "/";
};

export default function Storage({ sample }: { sample: Sample | null }) {
  const [home, setHome] = useState<string | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    call<string | null>("home_folder").then(setHome).catch(() => {});
  }, []);

  const run = async (path: string) => {
    setBusy(path);
    setError("");
    try {
      setScan(await call<Scan>("scan_folder", { path }));
      setBusy(null);
    } catch (e) {
      // a cancelled scan was replaced or stopped on purpose; the newer state wins
      if (String(e) !== "cancelled") {
        setError(String(e));
        setBusy(null);
      }
    }
  };
  const stop = () => {
    call("cancel_scan");
    setBusy(null);
  };

  const parent = scan ? parentOf(scan.path) : null;

  return (
    <>
      <div className="toolbar">
        <span>measure:</span>
        {home && <button onClick={() => run(home)}>my user folder</button>}
        {sample?.disks.map((d) => (
          <button key={d.mount} onClick={() => run(d.mount)}>
            drive {d.mount}
          </button>
        ))}
      </div>

      {busy && (
        <div className="notice">
          <div>
            measuring {busy}. a whole drive can take several minutes
          </div>
          <button onClick={stop}>stop</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!scan && !busy && <p className="muted">pick a folder or drive to see what is using the space. nothing is changed or deleted</p>}

      {scan && (
        <>
          <div className="toolbar">
            {parent && <button onClick={() => run(parent)}>up one level</button>}
            <button onClick={() => call("open_folder", { path: scan.path }).catch((e) => setError(String(e)))}>open in explorer</button>
            <span>
              <strong>{scan.path}</strong> <span className="muted">{bytes(scan.total)}</span>
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th>name</th>
                <th className="num">size</th>
                <th className="share">share</th>
              </tr>
            </thead>
            <tbody>
              {scan.entries.map((e) => (
                <tr key={e.path}>
                  <td>
                    {e.folder ? (
                      <button className="link" onClick={() => run(e.path)}>
                        {e.name}\
                      </button>
                    ) : (
                      e.name
                    )}
                  </td>
                  <td className="num">{bytes(e.size)}</td>
                  <td className="share">
                    <div className="bar" style={{ width: `${scan.total ? (e.size / scan.total) * 100 : 0}%` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {scan.skipped > 0 && <p className="muted">{scan.skipped} folders could not be read, so the total is lower than the real one</p>}
        </>
      )}
    </>
  );
}
