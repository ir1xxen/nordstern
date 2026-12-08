import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { call } from "../lib/api";
import { report } from "../lib/report";
import { isTauri } from "../lib/tauri";

/** what the right-click menu by the clock asks for */
export function useTray(actions: { small: () => void; speed: () => void }) {
  const latest = useRef(actions);
  latest.current = actions;

  useEffect(() => {
    if (!isTauri()) return;
    const stop = listen<string>("tray", async ({ payload }) => {
      if (payload === "small") latest.current.small();
      if (payload === "speed") latest.current.speed();
      if (payload !== "report") return;
      // the window may be hidden, so a notification says how it went
      let body = "paste it wherever you need it";
      let title = "report copied";
      try {
        await call("copy_text", { text: await report() });
      } catch (e) {
        title = "could not copy the report";
        body = String(e);
      }
      call("notify", { title, body }).catch(() => {});
    });
    return () => {
      stop.then((f) => f());
    };
  }, []);
}
