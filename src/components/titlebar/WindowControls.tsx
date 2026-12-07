import { CloseIcon, MaximizeIcon, MinimizeIcon, RestoreIcon } from "./icons";
import type { AppWindow } from "../../hooks/useAppWindow";

type Props = Pick<AppWindow, "maximized" | "minimize" | "toggleMaximize" | "close">;

/**
 * Minimize / Maximize-Restore / Close.
 * These are plain buttons WITHOUT `data-tauri-drag-region`, so pressing them never starts a drag.
 */
export default function WindowControls({ maximized, minimize, toggleMaximize, close }: Props) {
  return (
    <div className="wc" role="group" aria-label="window controls">
      <button type="button" className="wc-btn" onClick={minimize} aria-label="minimize" title="minimize">
        <MinimizeIcon />
      </button>
      <button
        type="button"
        className="wc-btn"
        onClick={toggleMaximize}
        aria-label={maximized ? "restore" : "maximize"}
        title={maximized ? "restore" : "maximize"}
      >
        {maximized ? <RestoreIcon /> : <MaximizeIcon />}
      </button>
      <button type="button" className="wc-btn wc-close" onClick={close} aria-label="close" title="close">
        <CloseIcon />
      </button>
    </div>
  );
}
