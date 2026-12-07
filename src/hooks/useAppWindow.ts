import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow, type Window } from "@tauri-apps/api/window";
import { isTauri } from "../lib/tauri";

export interface AppWindow {
  /** False in a plain browser: the controls render but do nothing. */
  native: boolean;
  maximized: boolean;
  focused: boolean;
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
}

/**
 * Thin, typed wrapper over the Tauri v2 Window API.
 * Keeps `maximized` / `focused` in sync with the real window, including changes made
 * outside the UI (double-click on the drag region, Win+Up, snapping, the taskbar).
 */
export function useAppWindow(): AppWindow {
  const native = isTauri();
  const [maximized, setMaximized] = useState(false);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    if (!native) return;
    const win = getCurrentWindow();
    let alive = true;
    const unlisteners: Array<() => void> = [];
    // listen() resolves asynchronously; if we unmounted meanwhile, detach immediately
    const keep = (p: Promise<() => void>) => p.then((un) => (alive ? unlisteners.push(un) : un())).catch(() => {});

    const sync = () =>
      win
        .isMaximized()
        .then((m) => alive && setMaximized(m))
        .catch(() => {});

    sync();
    keep(win.onResized(sync)); // fires on maximize, restore and manual resize
    keep(win.onFocusChanged(({ payload }) => setFocused(payload)));
    win
      .isFocused()
      .then((f) => alive && setFocused(f))
      .catch(() => {});

    return () => {
      alive = false;
      unlisteners.forEach((un) => un());
    };
  }, [native]);

  const run = useCallback(
    (fn: (w: Window) => Promise<void>) => {
      if (native) fn(getCurrentWindow()).catch((e) => console.error("window action failed", e));
    },
    [native]
  );

  const minimize = useCallback(() => run((w) => w.minimize()), [run]);
  const toggleMaximize = useCallback(() => run((w) => w.toggleMaximize()), [run]);
  const close = useCallback(() => run((w) => w.close()), [run]);

  return { native, maximized, focused, minimize, toggleMaximize, close };
}
