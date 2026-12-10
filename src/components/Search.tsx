import { useEffect, useState } from "react";
import { call, type InstalledApp, type Sample } from "../lib/api";
import { answer } from "../lib/convert";
import { PAGES, type PageId } from "../lib/pages";

interface Hit {
  label: string;
  kind: string;
  page: PageId;
  bed?: boolean;
  copy?: string;
  find?: string;
}

/** ctrl+k: jump to a page, a running process or an installed app. */
export default function Search({ sample, pick, close, sleep }: { sample: Sample | null; pick: (page: PageId, find?: string) => void; close: () => void; sleep: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  useEffect(() => {
    call<InstalledApp[]>("installed_apps").then(setApps).catch(() => {});
  }, []);

  const q = query.trim().toLowerCase();
  const match = (s: string) => s.toLowerCase().includes(q);
  const running = [...new Set((sample?.processes ?? []).map((p) => p.name))];
  const result = answer(query);
  const hits: Hit[] = [
    ...(result ? [{ label: `= ${result}`, kind: "enter to copy", page: "overview" as const, copy: result }] : []),
    ...(["bed", "sleep", "nap"].includes(q) ? [{ label: "go to bed", kind: "shh", page: "overview" as const, bed: true }] : []),
    ...PAGES.filter((p) => match(p.title)).map((p) => ({ label: p.title, kind: "page", page: p.id })),
    ...(q
      ? [
          ...running.filter(match).map((name) => ({ label: name, kind: "running", page: "processes" as const, find: name })),
          ...apps.filter((a) => match(a.name)).map((a) => ({ label: a.name, kind: "app", page: "apps" as const, find: a.name })),
        ]
      : []),
  ].slice(0, q ? 9 : PAGES.length);

  const choose = (hit?: Hit) => {
    if (!hit) return;
    if (hit.copy) call("copy_text", { text: hit.copy }).catch(() => {});
    else if (hit.bed) sleep();
    else pick(hit.page, hit.find);
    close();
  };

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="palette" role="dialog" aria-label="search">
        <input
          autoFocus
          type="search"
          placeholder="search, or type 5 km to mi"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
            else if (e.key === "Enter") choose(hits[index]);
            else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setIndex((i) => (i + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % (hits.length || 1));
            }
          }}
        />
        <div className="hits">
          {hits.map((h, i) => (
            <button key={`${h.kind}-${h.label}`} className={i === index ? "on" : ""} onMouseEnter={() => setIndex(i)} onClick={() => choose(h)}>
              <span>{h.label}</span>
              <span className="muted">{h.kind}</span>
            </button>
          ))}
          {hits.length === 0 && <p className="muted">nothing found</p>}
        </div>
      </div>
    </div>
  );
}
