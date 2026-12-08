import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import TrayMenu from "./components/TrayMenu";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "./lib/tauri";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "./styles.css";

// no browser right-click menu; text boxes keep it for copy and paste
window.addEventListener("contextmenu", (e) => {
  if (!(e.target as Element).closest('input[type="search"], input[type="text"], textarea')) e.preventDefault();
});

// the menu by the clock is a second window running the same page
const menu = isTauri() && getCurrentWindow().label === "menu";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {menu ? <TrayMenu /> : <App />}
  </React.StrictMode>
);
