import { useCallback, useEffect, useState } from "react";
import { call, type UpdateStatus } from "../lib/api";

const EVERY = 4 * 60 * 60 * 1000;

/** Checks for a new build at launch and every few hours. */
export function useUpdater() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      setStatus(await call<UpdateStatus>("check_update"));
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, EVERY);
    return () => clearInterval(timer);
  }, [check]);

  const restart = useCallback(() => {
    call("restart_app").catch((e) => setError(String(e)));
  }, []);

  return { status, error, checking, check, restart };
}
export type Updater = ReturnType<typeof useUpdater>;
