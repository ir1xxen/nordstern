import { useEffect, useState } from "react";
import type { Updater } from "../hooks/useUpdater";
import { call } from "../lib/api";
import SmallSettings from "../components/SmallSettings";
import type { Small } from "../lib/small";
import { ACCENTS, HOTKEYS, THEMES, type Look, type Theme } from "../lib/theme";
import BackupCard from "../components/BackupCard";

const THEME_NAMES: Record<Theme, string> = { system: "match windows", light: "light", gray: "dark gray", dark: "black", midnight: "midnight blue" };

type Props = { look: Look; setLook: (l: Look) => void; updater: Updater; small: Small; setSmall: (s: Small) => void; openSmall: () => void; hotkeyError: string; playIntro: () => void };

export default function Settings({ look, setLook, updater, small, setSmall, openSmall, hotkeyError, playIntro }: Props) {
  const [startup, setStartup] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    call<boolean>("startup_enabled").then(setStartup).catch(() => {});
  }, []);

  const toggle = async (enabled: boolean) => {
    try {
      await call("set_startup", { enabled });
      setStartup(enabled);
      setError("");
    } catch (e) {
      setError(String(e));
    }
  };

  const { status } = updater;
  const updateText = updater.checking
    ? "checking…"
    : updater.error
      ? `could not check: ${updater.error}`
      : status?.state === "ready"
        ? `version ${status.version} is ready`
        : status?.state === "current"
          ? "you have the latest version"
          : status?.state === "disabled"
            ? "updates are not set up in this build"
            : "";

  return (
    <>
      <section className="card">
        <h2>appearance</h2>
        <div className="toolbar" role="radiogroup" aria-label="theme">
          {THEMES.map((t) => (
            <label key={t}>
              <input type="radio" name="theme" checked={look.theme === t} onChange={() => setLook({ ...look, theme: t })} />
              {THEME_NAMES[t]}
            </label>
          ))}
        </div>
        <h2 className="gap">color</h2>
        <div className="swatches" role="radiogroup" aria-label="color">
          {ACCENTS.map((a) => (
            <button key={a} data-c={a} role="radio" aria-checked={look.accent === a} aria-label={a} title={a} onClick={() => setLook({ ...look, accent: a })} />
          ))}
          <input
            type="color"
            role="radio"
            aria-checked={look.accent === "custom"}
            aria-label="pick your own"
            title="pick your own"
            value={look.custom}
            onClick={() => setLook({ ...look, accent: "custom" })}
            onChange={(e) => setLook({ ...look, accent: "custom", custom: e.target.value })}
          />
        </div>
        <label className="gap">
          <input type="checkbox" checked={look.effects} onChange={(e) => setLook({ ...look, effects: e.target.checked })} />
          little animations
        </label>
        <div className="toolbar">
          <button onClick={playIntro}>play the opening animation</button>
          <span className="muted">it plays by itself on the first open after your pc starts</span>
        </div>
      </section>

      <SmallSettings small={small} setSmall={setSmall} open={openSmall} />

      <section className="card">
        <h2>startup and tray</h2>
        <label>
          <input type="checkbox" checked={startup} onChange={(e) => toggle(e.target.checked)} />
          start with windows
        </label>
        <p className="muted">starts quietly by the clock. if you move the app to another folder, turn this on again</p>
        <label className="gap">
          <input type="checkbox" checked={look.tray} onChange={(e) => setLook({ ...look, tray: e.target.checked })} />
          keep running by the clock when closed
        </label>
        <p className="muted">you get a notification if a drive or your memory is nearly full, or your graphics card runs very hot. right-click the tray icon for shortcuts or to quit</p>
        <label className="gap">
          show or hide from anywhere
          <select value={look.hotkey} onChange={(e) => setLook({ ...look, hotkey: e.target.value })}>
            <option value="">off</option>
            {HOTKEYS.map((k) => (
              <option key={k} value={k}>
                {k.split("+").join(" + ")}
              </option>
            ))}
          </select>
        </label>
        {hotkeyError && <p role="alert">{hotkeyError}</p>}
        {error && <p role="alert">{error}</p>}
      </section>

      <BackupCard />

      <section className="card">
        <h2>updates</h2>
        <p>
          version {__APP_VERSION__}
          {updateText && `. ${updateText}`}
        </p>
        <div className="toolbar">
          <button onClick={updater.check} disabled={updater.checking}>
            check for updates
          </button>
          {status?.state === "ready" && <button onClick={updater.restart}>restart now</button>}
        </div>
      </section>

      <section className="card">
        <h2>what goes over the internet</h2>
        <p className="muted">
          a connection test to 1.1.1.1 (Cloudflare) every few seconds, a check for updates on GitHub, test data to Cloudflare when you run a speed test, and connections to Amazon servers when you test ping. none of it includes anything about your pc
        </p>
      </section>
    </>
  );
}
