import { Fragment, useEffect, useRef, useState } from "react";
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
import Tools from "./pages/Tools";
import Health from "./pages/Health";
import History from "./pages/History";
import { useHistory } from "./hooks/useHistory";
import { useDrops } from "./hooks/useDrops";
import { useCompact } from "./hooks/useCompact";
import Compact from "./components/Compact";
import Search from "./components/Search";
import { useCheckup } from "./hooks/useCheckup";
import { Icon, PAGES, type PageId } from "./lib/pages";
import { loadSmall, saveSmall } from "./lib/small";
import { useScale } from "./hooks/useScale";
import Bed from "./components/Bed";
import { useWatch } from "./hooks/useWatch";
import Intro from "./components/Intro";
import { useIntro } from "./hooks/useIntro";
import { useTray } from "./hooks/useTray";
import { loadSession, saveSession } from "./lib/session";

export default function App() {
  const [session] = useState(loadSession);
  const [page, setPage] = useState<PageId>(session.page);
  const [hotkeyError, setHotkeyError] = useState("");
  const [speedAsked, setSpeedAsked] = useState(0);
  const [look, setLook] = useState(loadLook);
  const readings = useReadings();
  const updater = useUpdater();
  useEffect(() => applyLook(look), [look]);
  useEffect(() => {
    call("set_keep_in_tray", { enabled: look.tray }).catch(() => {});
  }, [look.tray]);
  useEffect(() => {
    setHotkeyError("");
    call("set_hotkey", { keys: look.hotkey }).catch((e) => setHotkeyError(String(e)));
  }, [look.hotkey]);
  useAlerts(readings, look.tray);
  const history = useHistory(readings);
  const outages = useDrops(readings.latency);
  const recap = useWatch(readings, outages.drops, look.tray);
  const [asleep, setAsleep] = useState(false);
  const checkup = useCheckup();
  const [small, setSmall] = useState(loadSmall);
  useEffect(() => saveSmall(small), [small]);
  const { compact, enter, leave } = useCompact(small);
  const [searching, setSearching] = useState(false);
  const [find, setFind] = useState<string>();
  const go = (id: PageId, text?: string) => {
    setFind(text);
    setPage(id);
  };
  useScale();

  // the small view is too small for it, and no animations means none
  const intro = useIntro(look.effects && !session.compact && !matchMedia("(prefers-reduced-motion: reduce)").matches);

  // back to how it was closed, then the window can appear
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !intro.checked) return;
    restored.current = true;
    (async () => {
      if (session.compact) await enter();
      await call("ready");
    })().catch(() => {});
  }, [session, enter, intro.checked]);
  useEffect(() => saveSession({ page, compact }), [page, compact]);

  useTray({
    small: enter,
    speed: async () => {
      if (compact) await leave();
      go("speed");
      setSpeedAsked((n) => n + 1);
    },
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey) return;
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearching((s) => !s);
        return;
      }
      // settings has its own key, the numbers cover the rest
      const target = e.key === "," ? "settings" : PAGES[e.key === "0" ? 9 : Number(e.key) - 1]?.id;
      if (target) {
        e.preventDefault();
        setFind(undefined);
        setPage(target);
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
      {intro.show && !compact && <Intro done={intro.done} />}
      {compact ? <Compact readings={readings} small={small} leave={leave} /> : <TitleBar title="Nordstern" />}
      {searching && !compact && <Search sample={readings.sample} pick={go} close={() => setSearching(false)} sleep={() => setAsleep(true)} />}
      {asleep && !compact && <Bed wake={() => setAsleep(false)} />}
      {/* only hidden in the small view, so scans and searches carry on */}
      <div className="body" hidden={compact}>
        <nav aria-label="pages">
          <button className="find" onClick={() => setSearching(true)}>
            search <kbd>ctrl k</kbd>
          </button>
          {PAGES.map((p, i) => (
            <Fragment key={p.id}>
              {p.group && p.group !== PAGES[i - 1]?.group && <span className="group">{p.group}</span>}
              <button className={p.group ? "" : "last"} aria-current={page === p.id ? "page" : undefined} title={p.id === "settings" ? "ctrl+," : i < 10 ? `ctrl+${(i + 1) % 10}` : undefined} onClick={() => go(p.id)}>
                <Icon path={p.icon} />
                {p.title}
              </button>
            </Fragment>
          ))}
          {updater.status?.state === "ready" && (
            <button className="update" onClick={updater.restart}>
              restart to update
            </button>
          )}
        </nav>
        <main>
          {readings.error && <p role="alert">could not read system information: {readings.error}</p>}
          {view("overview", <Overview readings={readings} checkup={checkup.data} drops={outages.drops} go={go} shrink={enter} recap={recap} />)}
          {view("health", <Health checkup={checkup} />)}
          {view("processes", <Processes sample={readings.sample} find={page === "processes" ? find : undefined} />)}
          {/* mounted on demand so the port list is fresh each visit */}
          {page === "network" && view("network", <Network readings={readings} {...outages} />)}
          {view("storage", <Storage sample={readings.sample} />)}
          {view("speed", <Speed asked={speedAsked} />)}
          {page === "startup" && view("startup", <Startup />)}
          {page === "apps" && view("apps", <Apps find={find} />)}
          {page === "history" && view("history", <History history={history} />)}
          {page === "pc" && view("pc", <PcInfo />)}
          {view("tools", <Tools />)}
          {view("settings", <Settings look={look} setLook={setLook} updater={updater} small={small} setSmall={setSmall} openSmall={enter} hotkeyError={hotkeyError} playIntro={intro.play} />)}
        </main>
      </div>
    </div>
  );
}
