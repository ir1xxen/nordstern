import { useState } from "react";
import type { Drop } from "../hooks/useDrops";
import { call } from "../lib/api";
import { duration } from "../lib/format";

const when = (at: number) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const length = (s: number) => (s < 60 ? `${s} s` : duration(s));

const side = (d: Drop) => (d.where === "home" ? ", your side (pc or router)" : d.where === "outside" ? ", past your router" : "");

export default function DropsCard({ drops, downSince }: { drops: Drop[]; downSince: number | null }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = ["internet drops", ...drops.map((d) => `${when(d.at)}: down for ${length(d.seconds)}${side(d)}`)].join("\n");
    await call("copy_text", { text });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card">
      <h2>internet drops</h2>
      {downSince && <p role="alert">down right now, since {when(downSince)}</p>}
      {drops.length === 0 ? (
        <p className="muted">none recorded</p>
      ) : (
        <>
          {drops.slice(0, 8).map((d) => (
            <p key={d.at}>
              {when(d.at)} <span className="muted">
                down for {length(d.seconds)}
                {side(d)}
              </span>
            </p>
          ))}
          <div className="toolbar">
            <button onClick={copy}>{copied ? "copied" : `copy all ${drops.length}`}</button>
          </div>
        </>
      )}
      <p className="muted">only recorded while the app is running</p>
    </section>
  );
}
