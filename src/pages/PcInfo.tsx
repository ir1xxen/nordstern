import { useEffect, useState } from "react";
import { call, type Specs } from "../lib/api";
import { bytes } from "../lib/format";
import { report } from "../lib/report";

export default function PcInfo() {
  const [specs, setSpecs] = useState<Specs | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"specs" | "report" | null>(null);
  const [building, setBuilding] = useState(false);
  const [gpus, setGpus] = useState<{ name: string; celsius: number }[]>([]);

  useEffect(() => {
    const read = () => call<{ name: string; celsius: number }[]>("gpu_temps").then(setGpus).catch(() => {});
    read();
    const timer = setInterval(read, 3000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    call<Specs>("specs")
      .then(setSpecs)
      .catch((e) => setError(String(e)));
  }, []);

  if (error && !specs) return <p role="alert">{error}</p>;
  if (!specs) return <p className="muted">reading your hardware…</p>;

  const { ram } = specs;
  const memory = [
    bytes(specs.memory),
    [ram.kind, ram.speed ? `at ${ram.speed} MT/s` : ""].filter(Boolean).join(" "),
    ram.slots ? `${ram.used_slots} of ${ram.slots} slots used` : "",
  ];
  const rows: [string, string][] = [
    ["model", specs.model],
    ["motherboard", specs.board === specs.model ? "" : specs.board],
    ["BIOS", specs.bios],
    ["system", specs.os],
    ["processor", `${specs.cpu} (${specs.cores} cores, ${specs.threads} threads${specs.ghz ? `, ${specs.ghz.toFixed(1)} GHz` : ""})`],
    ["graphics", specs.graphics.join(", ")],
    ["screens", specs.screens.join(", ")],
    ["memory", memory.filter(Boolean).join(", ")],
    ["storage", bytes(specs.storage)],
    ...specs.drives.map((d): [string, string] => [`drive ${d.mount}`, `${bytes(d.total)} ${d.kind}`.trim()]),
  ];
  const shown = rows.filter(([, v]) => v);
  const health = specs.battery && Math.min(100, Math.round((specs.battery.full / specs.battery.design) * 100));

  const copy = async (which: "specs" | "report") => {
    setBuilding(true);
    try {
      const text = which === "specs" ? shown.map(([k, v]) => `${k}: ${v}`).join("\n") : await report();
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(null), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setBuilding(false);
    }
  };

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <table>
        <tbody>
          {shown.map(([k, v]) => (
            <tr key={k}>
              <td className="muted">{k}</td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="toolbar">
        <button className="primary" onClick={() => copy("report")} disabled={building}>
          {copied === "report" ? "copied" : building ? "putting it together…" : "copy report"}
        </button>
        <button onClick={() => copy("specs")} disabled={building}>
          {copied === "specs" ? "copied" : "copy specs"}
        </button>
        <span className="muted">your name and the pc's name aren't included</span>
      </div>

      {gpus.map((g) => (
        <section className="card" key={g.name}>
          <h2>{g.name} temperature</h2>
          <p className="big">{Math.round(g.celsius)}°C</p>
          <p className="muted">processor temperature isn't shown: reading it needs a system driver, which some game anti-cheats object to</p>
        </section>
      ))}

      {specs.battery && health !== null && (
        <section className="card">
          <h2>battery health</h2>
          <p className="big">{health}%</p>
          <div className="track">
            <div className="bar" style={{ width: `${health}%` }} />
          </div>
          <p className="muted">
            it holds {(specs.battery.full / 1000).toFixed(1)} Wh now, and held {(specs.battery.design / 1000).toFixed(1)} Wh when new
          </p>
        </section>
      )}
    </>
  );
}
