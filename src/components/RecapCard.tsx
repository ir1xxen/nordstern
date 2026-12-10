import { useState } from "react";
import type { Recap } from "../hooks/useWatch";
import { duration } from "../lib/format";

const HIDDEN = "nova.recapSeen";

export default function RecapCard({ recap }: { recap: Recap | null }) {
  const [seen, setSeen] = useState(() => Number(localStorage.getItem(HIDDEN)));
  if (!recap || recap.at === seen || Date.now() - recap.at > 86_400_000) return null;

  const hide = () => {
    localStorage.setItem(HIDDEN, String(recap.at));
    setSeen(recap.at);
  };

  return (
    <section className="card">
      <h2>your last full screen session</h2>
      <p>
        {new Date(recap.at).toLocaleTimeString([], { timeStyle: "short" })}, {duration(recap.minutes * 60)}
      </p>
      <p className="muted">
        highest: {recap.gpu ? `graphics ${Math.round(recap.gpu)} °C, ` : ""}processor {recap.cpu.toFixed(0)}%, memory {recap.memory.toFixed(0)}%, response time {recap.ping} ms
      </p>
      <p className="muted">{recap.drops ? `the internet dropped ${recap.drops} time${recap.drops === 1 ? "" : "s"}` : "no internet drops"}</p>
      <div className="toolbar">
        <button onClick={hide}>hide</button>
      </div>
    </section>
  );
}
