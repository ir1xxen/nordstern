import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./tauri";

export interface Disk {
  mount: string;
  total: number;
  free: number;
}
export interface Process {
  pid: number;
  name: string;
  cpu: number;
  memory: number;
}
export interface Sample {
  cpu: number;
  memoryUsed: number;
  memoryTotal: number;
  down: number;
  up: number;
  uptime: number;
  disks: Disk[];
  processes: Process[];
}
export interface Port {
  protocol: string;
  port: number;
  address: string;
  remote: string;
  pid: number;
  process: string;
}
export interface Entry {
  name: string;
  path: string;
  size: number;
  folder: boolean;
}
export interface Scan {
  path: string;
  entries: Entry[];
  total: number;
  skipped: number;
}
export interface StartupItem {
  source: string;
  name: string;
  command: string;
  enabled: boolean;
  editable: boolean;
}
export interface Specs {
  board: string;
  bios: string;
  ghz: number;
  ram: { kind: string; speed: number; used_slots: number; slots: number };
  screens: string[];
  drives: { mount: string; kind: string; total: number }[];
  model: string;
  os: string;
  cpu: string;
  cores: number;
  threads: number;
  memory: number;
  graphics: string[];
  storage: number;
  battery: { design: number; full: number } | null;
}
export interface Change {
  at: number;
  kind: string;
  name: string;
}
/** null means Windows didn't answer that part */
export interface Checkup {
  drives: { name: string; kind: string; health: string }[] | null;
  restart: boolean | null;
  updates: number | null;
  antivirus: { name: string; on: boolean }[] | null;
  bluescreens: { at: number; code: number }[] | null;
  changes: Change[] | null;
  shutdowns: number[] | null;
  crashes: { at: number; app: string; froze: boolean }[] | null;
}
export interface InstalledApp {
  name: string;
  publisher: string;
  size: number | null;
}
export interface Wifi {
  name: string;
  signal: number;
  channel: number | null;
  mbps: number;
}
export interface UpdateStatus {
  state: "disabled" | "current" | "ready";
  version: string | null;
}

/** Calls the Rust backend. In `npm run dev` without Tauri, sample data stands in (never shipped). */
export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) return invoke<T>(command, args);
  if (import.meta.env.DEV) return (await import("./devData")).fake(command, args) as T;
  throw new Error("this needs the desktop app");
}
