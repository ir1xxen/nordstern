/** "dark" is the black one; the name is what older versions saved */
export const THEMES = ["system", "light", "gray", "dark", "midnight"] as const;
export type Theme = (typeof THEMES)[number];
export const ACCENTS = ["violet", "blue", "teal", "green", "orange", "pink", "red", "yellow", "indigo", "cyan", "lime", "mono"] as const;
export type Accent = (typeof ACCENTS)[number] | "custom";

export interface Look {
  theme: Theme;
  accent: Accent;
  /** the picked color, used when accent is "custom" */
  custom: string;
  effects: boolean;
  /** closing the window keeps the app by the clock, with alerts */
  tray: boolean;
  /** shows or hides the app from anywhere, empty when off */
  hotkey: string;
}

export const HOTKEYS = ["ctrl+alt+n", "ctrl+alt+space", "ctrl+shift+f10"];

const KEY = "nova.look";
const DEFAULT: Look = { theme: "system", accent: "violet", custom: "#8b5cf6", effects: true, tray: false, hotkey: "" };

export function loadLook(): Look {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // versions before 0.3 stored only the theme
    const old = localStorage.getItem("nova.theme");
    return {
      theme: THEMES.includes(saved.theme) ? saved.theme : old === "light" || old === "dark" ? old : DEFAULT.theme,
      accent: saved.accent === "custom" || ACCENTS.includes(saved.accent) ? saved.accent : DEFAULT.accent,
      custom: /^#[0-9a-f]{6}$/i.test(saved.custom) ? saved.custom : DEFAULT.custom,
      effects: typeof saved.effects === "boolean" ? saved.effects : DEFAULT.effects,
      tray: typeof saved.tray === "boolean" ? saved.tray : DEFAULT.tray,
      hotkey: HOTKEYS.includes(saved.hotkey) ? saved.hotkey : DEFAULT.hotkey,
    };
  } catch {
    return DEFAULT;
  }
}

export function applyLook({ theme, accent, custom, effects, tray, hotkey }: Look) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  root.dataset.accent = accent;
  // a picked color is darkened for light mode and lightened for dark mode so it stays readable
  if (accent === "custom") root.style.setProperty("--accent", `light-dark(color-mix(in srgb, ${custom} 65%, black), color-mix(in srgb, ${custom} 70%, white))`);
  else root.style.removeProperty("--accent");
  root.dataset.effects = effects ? "on" : "off";
  try {
    localStorage.setItem(KEY, JSON.stringify({ theme, accent, custom, effects, tray, hotkey }));
  } catch {
    /* storage unavailable */
  }
}
