import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import logo from "../assets/logo.svg";
import { isTauri } from "../lib/tauri";

/** Covers the app, plays once the window can be seen, then gets out of the way. A click or key skips it. */
export default function Intro({ done }: { done: () => void }) {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!isTauri()) {
      setPlaying(true);
      return;
    }
    // after a quiet start the window stays hidden until it is asked for
    const timer = setInterval(async () => {
      if (!(await getCurrentWindow().isVisible())) return;
      clearInterval(timer);
      setPlaying(true);
    }, 150);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", done);
    return () => window.removeEventListener("keydown", done);
  }, [done]);

  return (
    <div className="intro" data-playing={playing} onClick={done} onAnimationEnd={(e) => e.target === e.currentTarget && done()} aria-hidden="true">
      <div className="intro-logo">
        <img src={logo} alt="" />
      </div>
      <p>Nordstern</p>
    </div>
  );
}
