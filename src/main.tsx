import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import SettingsPage from "./SettingsPage";
import OcrSelectionPage from "./OcrSelectionPage";
import { viewFromSearch } from "./settings";

// O mesmo bundle serve as duas janelas: o notch e as configurações (?view=settings).
const view = viewFromSearch(window.location.search);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {view === "settings" ? <SettingsPage /> : view === "ocr" ? <OcrSelectionPage /> : <App />}
  </React.StrictMode>,
);
