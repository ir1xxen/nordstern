import { CloseIcon, MaximizeIcon, MinimizeIcon, RestoreIcon } from "./icons";
import type { AppWindow } from "../../hooks/useAppWindow";

type Props = Pick<AppWindow, "maximized" | "minimize" | "toggleMaximize" | "close">;

/**
 * Minimize / Maximize-Restore / Close.
 * These are plain buttons WITHOUT `data-tauri-drag-region`, so pressing them never starts a drag.
 */
export default function WindowControls({ maximized, minimize, toggleMaximize, close }: Props) {
  return (
    <div className="wc" role="group" aria-label="Window controls">
      <button type="button" className="wc-btn" onClick={minimize} aria-label="Minimize" title="Minimize">
        <MinimizeIcon />
      </button>
      <button
        type="button"
        className="wc-btn"
        onClick={toggleMaximize}
        aria-label={maximized ? "Restore" : "Maximize"}
        title={maximized ? "Restore" : "Maximize"}
      >
        {maximized ? <RestoreIcon /> : <MaximizeIcon />}
      </button>
      <button type="button" className="wc-btn wc-close" onClick={close} aria-label="Close" title="Close">
        <CloseIcon />
      </button>
    </div>
  );
}
