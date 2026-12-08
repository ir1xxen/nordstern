import { useCallback, useEffect, useState } from "react";
import { call, type Checkup } from "../lib/api";
import { EMPTY, PARTS } from "../lib/checkup";

const KEY = "nova.checkup";

function load(): { data: Checkup; at: number } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v?.data) return { data: { ...EMPTY, ...v.data }, at: v.at };
  } catch {
    /* start fresh */
  }
  return { data: EMPTY, at: 0 };
}

export interface CheckupState {
  data: Checkup;
  /** when the shown answers are from, 0 if never */
  at: number;
  busy: boolean;
  error: string;
  run: () => void;
}

/** Shows the last answers right away and swaps in new ones as each part arrives. */
export function useCheckup(): CheckupState {
  const [saved, setSaved] = useState(load);
  const [waiting, setWaiting] = useState(0);
  const [error, setError] = useState("");

  const run = useCallback(() => {
    setError("");
    setWaiting(PARTS.length);
    for (const part of PARTS) {
      call<Partial<Checkup>>("checkup", { part })
        .then((answer) =>
          setSaved((s) => {
            const next = { data: { ...s.data, ...answer }, at: Date.now() };
            try {
              localStorage.setItem(KEY, JSON.stringify(next));
            } catch {
              /* storage unavailable */
            }
            return next;
          }),
        )
        .catch((e) => setError(String(e)))
        .finally(() => setWaiting((n) => n - 1));
    }
  }, []);
  useEffect(run, [run]);

  return { ...saved, busy: waiting > 0, error, run };
}
