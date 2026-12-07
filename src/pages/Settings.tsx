import { useEffect, useState } from "react";
import type { Updater } from "../hooks/useUpdater";
import { call } from "../lib/api";
import type { Theme } from "../lib/theme";

export default function Settings({ theme, setTheme, updater }: { theme: Theme; setTheme: (t: Theme) => void; updater: Updater }) {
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
    ? "Checking…"
    : updater.error
      ? `Could not check: ${updater.error}`
      : status?.state === "ready"
        ? `Version ${status.version} is ready.`
        : status?.state === "current"
          ? "You have the latest version."
          : status?.state === "disabled"
            ? "Updates are not set up in this build."
            : "";

  return (
    <>
      <section className="card">
        <h2>Appearance</h2>
        <div className="toolbar" role="radiogroup" aria-label="Theme">
          {(["system", "light", "dark"] as Theme[]).map((t) => (
            <label key={t}>
              <input type="radio" name="theme" checked={theme === t} onChange={() => setTheme(t)} />
              {t === "system" ? "Match Windows" : t === "light" ? "Light" : "Dark"}
            </label>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Startup</h2>
        <label>
          <input type="checkbox" checked={startup} onChange={(e) => toggle(e.target.checked)} />
          Start with Windows
        </label>
        <p className="muted">If you move the app to another folder, turn this on again.</p>
        {error && <p role="alert">{error}</p>}
      </section>

      <section className="card">
        <h2>Updates</h2>
        <p>
          Version {__APP_VERSION__}. {updateText}
        </p>
        <div className="toolbar">
          <button onClick={updater.check} disabled={updater.checking}>
            Check for updates
          </button>
          {status?.state === "ready" && <button onClick={updater.restart}>Restart now</button>}
        </div>
      </section>

      <section className="card">
        <h2>What goes over the internet</h2>
        <p className="muted">
          A connection test to 1.1.1.1 (Cloudflare) every few seconds, and a check for updates on GitHub. Nothing about your PC is sent in either.
        </p>
      </section>
    </>
  );
}
