import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./tauri";

async function send<T>(command: string, name: string, file: Blob, fallback: T): Promise<T> {
  if (!isTauri()) return fallback;
  return invoke<T>(command, new Uint8Array(await file.arrayBuffer()), { headers: { name: encodeURIComponent(name) } });
}

/** asks where, false if the dialog was closed */
export const saveFile = (name: string, file: Blob) => send("save_file", name, file, false);
/** into the folder picked with pick_folder */
export const saveInto = (name: string, file: Blob) => send<void>("save_into", name, file, undefined);

export const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail("could not make that image")), type, quality));
