import { useEffect } from "react";
import { call } from "../lib/api";
import { Icon, PAGES } from "../lib/pages";
import { applyLook, loadLook } from "../lib/theme";

const icon = (id: string) => PAGES.find((p) => p.id === id)!.icon;
const ITEMS = [
  ["open", "open", icon("overview")],
  ["small", "small view", "M4 4h16v16H4zM12 12h5v5h-5z"],
  ["speed", "speed test", icon("speed")],
  ["report", "copy report", "M9 9h11v11H9zM5 15H4V4h11v1"],
  ["quit", "quit", "M6 6l12 12M18 6 6 18"],
] as const;

const pick = (what: string) => call("tray_pick", { what }).catch(() => {});

export default function TrayMenu() {
  useEffect(() => {
    document.documentElement.dataset.menu = "on";
    // the theme may have changed since it was last open
    const refresh = () => applyLook(loadLook());
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && pick("close");
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="traymenu" role="menu">
      {ITEMS.map(([id, label, path]) => (
        <button key={id} role="menuitem" onClick={() => pick(id)}>
          <Icon path={path} />
          {label}
        </button>
      ))}
    </div>
  );
}
