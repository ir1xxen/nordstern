/** Settings and history that make sense on another pc. Window spots and checkup answers stay behind. */
type Check = (v: unknown) => boolean;

const record: Check = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const list =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
const numbers =
  (...keys: string[]): Check =>
  (v) =>
    record(v) && keys.every((k) => typeof (v as Record<string, unknown>)[k] === "number");

const KEYS: Record<string, Check> = {
  "nova.look": record,
  "nova.small": record,
  "nova.cards": list((v) => typeof v === "string"),
  "nova.speed": list(numbers("at", "down", "up")),
  "nova.drops": list(numbers("at", "seconds")),
};

export function pack(): string {
  const data: Record<string, unknown> = {};
  for (const [key, ok] of Object.entries(KEYS)) {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? "null");
      if (ok(value)) data[key] = value;
    } catch {
      /* skip anything damaged */
    }
  }
  return JSON.stringify({ app: "Nordstern", data }, null, 2);
}

/** Checks the whole file before changing anything. */
export function unpack(text: string) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    file = null;
  }
  const found = file?.app === "Nordstern" && record(file.data) ? Object.entries(KEYS).filter(([k]) => k in file.data) : [];
  if (!found.length || !found.every(([k, ok]) => ok(file.data[k]))) throw "that is not a Nordstern settings file";
  for (const [key] of found) localStorage.setItem(key, JSON.stringify(file.data[key]));
}
