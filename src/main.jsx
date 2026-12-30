import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import LimiteDeError from "./components/LimiteDeError.jsx";
import "../style.css";

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <LimiteDeError>
            <App />
        </LimiteDeError>
    </StrictMode>
);
