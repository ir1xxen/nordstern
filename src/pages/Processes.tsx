import { useState } from "react";
import { call, type Process, type Sample } from "../lib/api";
import { bytes } from "../lib/format";

type Key = "name" | "cpu" | "memory" | "pid";

export default function Processes({ sample }: { sample: Sample | null }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Key>("memory");
  const [confirm, setConfirm] = useState<Process | null>(null);
  const [message, setMessage] = useState("");

  const q = query.trim().toLowerCase();
  const rows = (sample?.processes ?? [])
    .filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.pid) === q)
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "pid" ? a.pid - b.pid : b[sort] - a[sort]));

  const end = async (p: Process) => {
    setConfirm(null);
    try {
      await call("end_process", { pid: p.pid, name: p.name });
      setMessage(`Ended ${p.name}.`);
    } catch (e) {
      setMessage(String(e));
    }
  };

  const head = (key: Key, label: string, numeric = false) => (
    <th className={numeric ? "num" : ""} aria-sort={sort === key ? (key === "name" || key === "pid" ? "ascending" : "descending") : "none"}>
      <button className="link" onClick={() => setSort(key)}>
        {label}
      </button>
    </th>
  );

  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder="Search by name or ID" aria-label="Search processes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <span className="muted">{rows.length} processes</span>
      </div>

      {confirm && (
        <div className="notice warn" role="alertdialog">
          <div>
            <strong>
              End {confirm.name} (ID {confirm.pid})?
            </strong>
            <div className="muted">Unsaved work in it will be lost. Ending a Windows component can make the PC unstable.</div>
          </div>
          <button className="danger" onClick={() => end(confirm)}>
            End process
          </button>
          <button onClick={() => setConfirm(null)}>Cancel</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}

      <table>
        <thead>
          <tr>
            {head("name", "Name")}
            {head("pid", "ID", true)}
            {head("cpu", "Processor", true)}
            {head("memory", "Memory", true)}
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.pid}>
              <td>{p.name}</td>
              <td className="num muted">{p.pid}</td>
              <td className="num">{p.cpu.toFixed(1)}%</td>
              <td className="num">{bytes(p.memory)}</td>
              <td className="num">
                <button
                  className="quiet"
                  onClick={() => {
                    setMessage("");
                    setConfirm(p);
                  }}
                >
                  End
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
