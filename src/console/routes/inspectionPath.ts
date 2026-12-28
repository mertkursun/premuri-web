import { ListChecks } from "lucide-react";
import type { PageAccess } from "../components/shell/menu";
import { CONSOLE_ROLES } from "../types/org";
import { CONSOLE_BASE } from "./paths";

/** Audit readiness (CONSOLE-AI-PLAN §5). Not one of `PATHS`: without the server's feature the address is no page. */
export const INSPECTION_PATH = `${CONSOLE_BASE}/inspection`;

export const INSPECTION_PAGE: PageAccess = { match: (path) => path === INSPECTION_PATH, roles: CONSOLE_ROLES, titleKey: "inspection", icon: ListChecks };
