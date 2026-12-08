import { useEffect } from "react";

/** Grows and shrinks everything under the title bar with the window. 1100×760 is the normal size. */
export function useScale() {
  useEffect(() => {
    const apply = () => {
      const scale = Math.min(1.35, Math.max(0.66, Math.min(window.innerWidth / 1100, window.innerHeight / 760)));
      document.documentElement.style.setProperty("--scale", scale.toFixed(3));
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);
}
