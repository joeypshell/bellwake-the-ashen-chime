import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BellwakeGame } from "../app/game/BellwakeGame";
import "../app/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Bellwake could not find its game viewport.");
}

createRoot(root).render(
  <StrictMode>
    <BellwakeGame />
  </StrictMode>,
);
