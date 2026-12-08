/** What the small view shows and how it looks. */
export const ITEMS = { cpu: "processor", memory: "memory", used: "memory used", gpu: "graphics", ping: "ping", down: "download", up: "upload", clock: "time" } as const;
export type Item = keyof typeof ITEMS;
export type Layout = "grid" | "column" | "bar";
export type Size = "small" | "medium" | "large";

export interface Small {
  /** shown items, in order */
  items: Item[];
  layout: Layout;
  size: Size;
  /** how solid the background is, in percent */
  solid: number;
  color: "text" | "accent" | "custom";
  custom: string;
}

export const ZOOM: Record<Size, number> = { small: 0.85, medium: 1, large: 1.3 };

const KEY = "nova.small";
const DEFAULT: Small = { items: ["cpu", "memory", "gpu", "ping", "down", "up"], layout: "grid", size: "medium", solid: 100, color: "text", custom: "#74d98f" };

export function loadSmall(): Small {
  try {
    const v = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    const items = Array.isArray(v.items) ? v.items.filter((i: string) => i in ITEMS) : [];
    return { ...v, items: items.length ? items : DEFAULT.items };
  } catch {
    return DEFAULT;
  }
}

export function saveSmall(small: Small) {
  try {
    localStorage.setItem(KEY, JSON.stringify(small));
  } catch {
    /* storage unavailable */
  }
}

/** the window size that fits the chosen items, in logical pixels */
export function windowSize({ items, layout, size }: Small): [number, number] {
  const n = items.length;
  const [w, h] = layout === "bar" ? [n * 100 + 52, 66] : layout === "column" ? [160, n * 54 + 48] : [260, Math.ceil(n / 2) * 62 + 48];
  return [Math.round(w * ZOOM[size]), Math.round(h * ZOOM[size])];
}
