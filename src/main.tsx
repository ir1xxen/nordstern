import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "./styles.css";

// no browser right-click menu; text boxes keep it for copy and paste
window.addEventListener("contextmenu", (e) => {
  if (!(e.target as Element).closest('input[type="search"], input[type="text"], textarea')) e.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
