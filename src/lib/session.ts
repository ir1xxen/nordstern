/** The page and view the app was closed on. */
import { PAGES, type PageId } from "./pages";

const KEY = "nova.session";

export function loadSession(): { page: PageId; compact: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { page: PAGES.some((p) => p.id === v.page) ? v.page : "overview", compact: v.compact === true };
  } catch {
    return { page: "overview", compact: false };
  }
}

export function saveSession(session: { page: PageId; compact: boolean }) {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable */
  }
}
