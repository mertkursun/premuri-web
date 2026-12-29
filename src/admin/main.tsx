import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles/tokens.css";
import "../styles/base.css";
import "../console/styles/tokens.css";
import "../console/styles/console.css";
import "../console/styles/auth.css";
import "../console/styles/shell.css";
import "../console/styles/data.css";
import "../console/styles/records.css";
import "./admin.css";
import { AdminRoot } from "./AdminRoot";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AdminRoot />
  </StrictMode>,
);
