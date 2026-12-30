import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import LimiteDeError from "./components/LimiteDeError.jsx";
import { escucharErrores } from "./lib/avisarError.js";
import "../style.css";

escucharErrores();

// Para abrir sin internet (ver sin-conexion.js). Después de cargar, para no demorar lo que se ve
if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    });
}

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <LimiteDeError>
            <App />
        </LimiteDeError>
    </StrictMode>
);
