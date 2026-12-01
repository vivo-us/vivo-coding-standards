import "@kosmeo-ui/react/styles.css";
import "react-toastify/dist/ReactToastify.css";
import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { App } from "@/app";
import "./main.css";

const root = document.getElementById("root");
if (!root) throw new Error("No #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
