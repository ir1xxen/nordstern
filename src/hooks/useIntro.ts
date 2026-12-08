import { useCallback, useEffect, useState } from "react";
import { call } from "../lib/api";

const KEY = "nova.boot";

/** True for the first open since the pc started. */
export function useIntro(allowed: boolean) {
  const [show, setShow] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    call<number | null>("boot_time")
      .then((boot) => {
        // worked out from the uptime, so it can wobble by a few seconds
        if (!boot || Math.abs(boot - Number(localStorage.getItem(KEY))) < 120) return;
        localStorage.setItem(KEY, String(boot));
        if (allowed) setShow(true);
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  return {
    show,
    /** the window waits for this, so the app does not flash before the animation */
    checked,
    play: useCallback(() => setShow(true), []),
    done: useCallback(() => setShow(false), []),
  };
}
