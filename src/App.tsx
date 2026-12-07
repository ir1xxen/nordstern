import { useEffect, useState } from "react";
import { TitleBar } from "./components/titlebar";
import { useReadings } from "./hooks/useReadings";
import { useUpdater } from "./hooks/useUpdater";
import { applyTheme, loadTheme, type Theme } from "./lib/theme";
import Overview from "./pages/Overview";
import Processes from "./pages/Processes";
import Network from "./pages/Network";
import Storage from "./pages/Storage";
import Settings from "./pages/Settings";

/** Add a tool here and render it below. Order sets the Ctrl+number shortcuts. */
const PAGES = [
  { id: "overview", title: "Overview" },
  { id: "processes", title: "Processes" },
  { id: "network", title: "Network" },
  { id: "storage", title: "Storage" },
  { id: "settings", title: "Settings" },
] as const;
type PageId = (typeof PAGES)[number]["id"];

export default function App() {
  const [page, setPage] = useState<PageId>("overview");
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const readings = useReadings();
  const updater = useUpdater();
  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.ctrlKey ? PAGES[Number(e.key) - 1] : undefined;
      if (target) {
        e.preventDefault();
        setPage(target.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // pages stay mounted so searches and folder scans survive switching
  const view = (id: PageId, node: React.ReactNode) => (
    <div className="page" hidden={page !== id}>
      <h1>{PAGES.find((p) => p.id === id)!.title}</h1>
      {node}
    </div>
  );

  return (
    <div className="shell">
      <TitleBar title="NOVA Dynamics" />
      <div className="body">
        <nav aria-label="Pages">
          {PAGES.map((p, i) => (
            <button key={p.id} aria-current={page === p.id ? "page" : undefined} title={`Ctrl+${i + 1}`} onClick={() => setPage(p.id)}>
              {p.title}
            </button>
          ))}
          {updater.status?.state === "ready" && (
            <button className="update" onClick={updater.restart}>
              Restart to update
            </button>
          )}
        </nav>
        <main>
          {readings.error && <p role="alert">Could not read system information: {readings.error}</p>}
          {view("overview", <Overview readings={readings} go={setPage} />)}
          {view("processes", <Processes sample={readings.sample} />)}
          {/* mounted on demand so the port list is fresh each visit */}
          {page === "network" && view("network", <Network readings={readings} />)}
          {view("storage", <Storage sample={readings.sample} />)}
          {view("settings", <Settings theme={theme} setTheme={setTheme} updater={updater} />)}
        </main>
      </div>
    </div>
  );
}
