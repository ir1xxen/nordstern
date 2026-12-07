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
export interface UpdateStatus {
  state: "disabled" | "current" | "ready";
  version: string | null;
}

/** Calls the Rust backend. In `npm run dev` without Tauri, sample data stands in (never shipped). */
export async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) return invoke<T>(command, args);
  if (import.meta.env.DEV) return (await import("./devData")).fake(command, args) as T;
  throw new Error("This needs the desktop app.");
}
