import { useCallback, useEffect, useRef, useState } from "react";
import { availableMonitors, getCurrentWindow, LogicalSize, PhysicalPosition } from "@tauri-apps/api/window";
import { call } from "../lib/api";
import { isTauri } from "../lib/tauri";
import { windowSize, type Small } from "../lib/small";

/** keep in step with minWidth and minHeight in tauri.conf.json */
const FULL_MIN = new LogicalSize(560, 420);
const SPOT = "nova.smallSpot";

/** the saved spot, unless the screen it was on is gone */
async function savedSpot(): Promise<PhysicalPosition | null> {
  try {
    const { x, y } = JSON.parse(localStorage.getItem(SPOT) ?? "null");
    const screens = await availableMonitors();
    const visible = screens.some((m) => x >= m.position.x - 20 && y >= m.position.y - 20 && x < m.position.x + m.size.width - 60 && y < m.position.y + m.size.height - 40);
    return visible ? new PhysicalPosition(x, y) : null;
  } catch {
    return null;
  }
}

/** Switches between the full app and the small view, resizing and moving the window to match. */
export function useCompact(small: Small) {
  const [compact, setCompact] = useState(false);
  const before = useRef<{ size: LogicalSize; spot: PhysicalPosition; maximized: boolean } | null>(null);
  const unlisten = useRef<(() => void) | null>(null);

  const on = useRef(false);

  const enter = useCallback(async () => {
    // entering twice would save the small size as the one to go back to
    if (on.current) return;
    on.current = true;
    setCompact(true);
    document.documentElement.dataset.small = "on";
    document.documentElement.style.setProperty("--solid", `${small.solid}%`);
    if (!isTauri()) return;
    try {
      await call("set_small", { on: true });
      const win = getCurrentWindow();
      const maximized = await win.isMaximized();
      if (maximized) await win.unmaximize();
      const size = (await win.innerSize()).toLogical(await win.scaleFactor());
      before.current = { size, spot: await win.outerPosition(), maximized };
      await win.setMaximizable(false);
      await win.setShadow(false);
      await win.setMinSize(new LogicalSize(80, 40));
      await win.setSize(new LogicalSize(...windowSize(small)));
      const spot = await savedSpot();
      if (spot) await win.setPosition(spot);
      unlisten.current = await win.onMoved(({ payload }) => localStorage.setItem(SPOT, JSON.stringify(payload)));
    } catch (e) {
      console.error("could not shrink the window", e);
    }
  }, [small]);

  const leave = useCallback(async () => {
    on.current = false;
    setCompact(false);
    delete document.documentElement.dataset.small;
    unlisten.current?.();
    unlisten.current = null;
    if (!isTauri() || !before.current) return;
    try {
      const win = getCurrentWindow();
      await win.setMaximizable(true);
      await win.setShadow(true);
      await win.setSize(before.current.size);
      await win.setMinSize(FULL_MIN);
      await win.setPosition(before.current.spot);
      if (before.current.maximized) await win.maximize();
      await call("set_small", { on: false });
    } catch (e) {
      console.error("could not restore the window", e);
    }
  }, []);

  useEffect(() => {
    if (!compact) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, leave]);

  return { compact, enter, leave };
}
