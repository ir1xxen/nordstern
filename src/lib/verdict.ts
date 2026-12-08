import type { Checkup } from "./api";
import type { Drop } from "../hooks/useDrops";
import type { Finding } from "./health";
import { status } from "./report";

export type Fix = { page: "health" | "processes" | "network" | "storage" } | { settings: "updates" | "security" | "network" };

export interface Problem {
  id: string;
  title: string;
  detail: string;
  button: string;
  fix: Fix;
}

/** most urgent first */
const ORDER = ["offline", "drives", "antivirus", "disk", "memory", "bluescreens", "restart", "cpu", "updates", "loss", "drops", "slow", "shutdowns"];

const FIXES: Record<string, [string, Fix]> = {
  offline: ["network settings", { settings: "network" }],
  drives: ["see the drives", { page: "health" }],
  antivirus: ["open security", { settings: "security" }],
  disk: ["find big files", { page: "storage" }],
  memory: ["see what's using it", { page: "processes" }],
  bluescreens: ["see why", { page: "health" }],
  restart: ["open windows update", { settings: "updates" }],
  cpu: ["see what's using it", { page: "processes" }],
  updates: ["open windows update", { settings: "updates" }],
  loss: ["look", { page: "network" }],
  drops: ["see when", { page: "network" }],
  slow: ["look", { page: "network" }],
  shutdowns: ["look", { page: "health" }],
};

const kind = (id: string) => id.split("-")[0];

/** Everything worth knowing from the live readings, the windows checkup and the drop log, in one list. */
export function verdict(findings: Finding[], checkup: Checkup, drops: Drop[]): Problem[] {
  const all = [...findings.map(({ id, title, detail }) => ({ id, title, detail })), ...status(checkup).filter((s) => !s.ok)];
  const today = drops.filter((d) => Date.now() - d.at < 24 * 60 * 60 * 1000).length;
  if (today) all.push({ id: "drops", title: `your internet dropped ${today === 1 ? "once" : `${today} times`} in the last day`, detail: "" });
  return all
    .map((p) => ({ id: p.id, title: p.title, detail: p.detail, button: FIXES[kind(p.id)][0], fix: FIXES[kind(p.id)][1] }))
    .sort((a, b) => ORDER.indexOf(kind(a.id)) - ORDER.indexOf(kind(b.id)));
}
