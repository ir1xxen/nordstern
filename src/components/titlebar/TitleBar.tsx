import WindowControls from "./WindowControls";
import { useAppWindow } from "../../hooks/useAppWindow";
import "./titlebar.css";

/**
 * Custom window title bar. Requires `"decorations": false` on the window.
 * `data-tauri-drag-region` applies only to the element carrying it, so the title uses
 * `pointer-events: none` to let presses fall through to the bar.
 */
export default function TitleBar({ title }: { title: string }) {
  const win = useAppWindow();
  return (
    <header className="titlebar" data-tauri-drag-region data-focused={win.focused}>
      <span className="tb-title">{title}</span>
      <WindowControls maximized={win.maximized} minimize={win.minimize} toggleMaximize={win.toggleMaximize} close={win.close} />
    </header>
  );
}
