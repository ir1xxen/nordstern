import { useState } from "react";
import { call } from "../lib/api";
import { pack, unpack } from "../lib/backup";

export default function BackupCard() {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const run = async (action: () => Promise<void>) => {
    setNote("");
    setError("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    }
  };

  const save = () =>
    run(async () => {
      if (await call<boolean>("export_settings", { text: pack() })) setNote("saved");
    });

  const load = () =>
    run(async () => {
      const text = await call<string | null>("import_settings");
      if (!text) return;
      unpack(text);
      // everything reads its saved values on start
      location.reload();
    });

  return (
    <section className="card">
      <h2>move to another pc</h2>
      <p className="muted">settings, layouts, speed tests and the drop log in one file. loading a file replaces what you have here</p>
      <div className="toolbar">
        <button onClick={save}>save to a file</button>
        <button onClick={load}>load a file</button>
        {note && <span className="muted">{note}</span>}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
