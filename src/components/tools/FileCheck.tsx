import { useState } from "react";
import { call } from "../../lib/api";

export default function FileCheck() {
  const [file, setFile] = useState<{ name: string; sha256: string } | null>(null);
  const [expected, setExpected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wanted = expected.trim().toLowerCase().replace(/^sha-?256:\s*/, "");

  const pick = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await call<{ name: string; sha256: string } | null>("hash_file");
      if (next) setFile(next);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>file check</h2>
      <p className="muted">is a download exactly what the site says it is? paste the sha-256 from the site and pick the file</p>
      <div className="toolbar">
        <input type="text" aria-label="sha-256 from the site" placeholder="sha-256 from the site" value={expected} onChange={(e) => setExpected(e.target.value)} />
        <button onClick={pick} disabled={busy}>
          {busy ? "reading…" : "pick a file"}
        </button>
      </div>
      {file && (
        <>
          <p>{file.name}</p>
          <p className="secret mono">{file.sha256}</p>
          {wanted && (
            <div className={`notice ${wanted === file.sha256 ? "good" : "warn"}`}>
              {wanted === file.sha256 ? "it matches" : "it does not match. do not run it unless you know why"}
            </div>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
