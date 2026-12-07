import { useEffect, useState } from "react";
import { TitleBar } from "./components/titlebar";
import { useReadings } from "./hooks/useReadings";
import { useUpdater } from "./hooks/useUpdater";
import { applyLook, loadLook } from "./lib/theme";
import Overview from "./pages/Overview";
import Processes from "./pages/Processes";
import Network from "./pages/Network";
import Storage from "./pages/Storage";
import Settings from "./pages/Settings";
import Speed from "./pages/Speed";
import Startup from "./pages/Startup";
import PcInfo from "./pages/PcInfo";
import { useAlerts } from "./hooks/useAlerts";
import { call } from "./lib/api";
import Apps from "./pages/Apps";
import Health from "./pages/Health";
import History from "./pages/History";
import { useHistory } from "./hooks/useHistory";

/** Add a tool here and render it below. Order sets the Ctrl+number shortcuts. */
const PAGES = [
  { id: "overview", title: "overview" },
  { id: "health", title: "health" },
  { id: "processes", title: "processes" },
  { id: "network", title: "network" },
  { id: "storage", title: "storage" },
  { id: "speed", title: "speed test" },
  { id: "startup", title: "startup apps" },
  { id: "apps", title: "apps" },
  { id: "history", title: "history" },
  { id: "pc", title: "pc info" },
  { id: "settings", title: "settings" },
] as const;
type PageId = (typeof PAGES)[number]["id"];

export default function App() {
  const [page, setPage] = useState<PageId>("overview");
  const [look, setLook] = useState(loadLook);
  const readings = useReadings();
  const updater = useUpdater();
  useEffect(() => applyLook(look), [look]);
  useEffect(() => {
    call("set_keep_in_tray", { enabled: look.tray }).catch(() => {});
  }, [look.tray]);
  useAlerts(readings, look.tray);
  const history = useHistory(readings);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = !e.ctrlKey ? undefined : e.key === "," ? PAGES.find((p) => p.id === "settings") : PAGES[e.key === "0" ? 9 : Number(e.key) - 1];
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
        <nav aria-label="pages">
          {PAGES.map((p, i) => (
            <button key={p.id} aria-current={page === p.id ? "page" : undefined} title={p.id === "settings" ? "ctrl+," : `ctrl+${(i + 1) % 10}`} onClick={() => setPage(p.id)}>
              {p.title}
            </button>
          ))}
          {updater.status?.state === "ready" && (
            <button className="update" onClick={updater.restart}>
              restart to update
            </button>
          )}
        </nav>
        <main>
          {readings.error && <p role="alert">could not read system information: {readings.error}</p>}
          {view("overview", <Overview readings={readings} go={setPage} />)}
          {/* always mounted: the check runs at launch so it is ready when opened */}
          {view("health", <Health />)}
          {view("processes", <Processes sample={readings.sample} />)}
          {/* mounted on demand so the port list is fresh each visit */}
          {page === "network" && view("network", <Network readings={readings} />)}
          {view("storage", <Storage sample={readings.sample} />)}
          {view("speed", <Speed />)}
          {page === "startup" && view("startup", <Startup />)}
          {page === "apps" && view("apps", <Apps />)}
          {page === "history" && view("history", <History history={history} />)}
          {page === "pc" && view("pc", <PcInfo />)}
          {view("settings", <Settings look={look} setLook={setLook} updater={updater} />)}
        </main>
      </div>
    </div>
  );
}
