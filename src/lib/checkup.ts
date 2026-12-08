import { call, type Checkup } from "./api";

/** Asked separately so quick answers don't wait for slow ones. */
export const PARTS = ["quick", "events", "updates"] as const;

export const EMPTY: Checkup = { drives: null, restart: null, updates: null, antivirus: null, bluescreens: null, shutdowns: null, changes: null, crashes: null };

export async function fullCheckup(): Promise<Checkup> {
  const parts = await Promise.all(PARTS.map((part) => call<Partial<Checkup>>("checkup", { part }).catch(() => ({}))));
  return Object.assign({ ...EMPTY }, ...parts);
}
