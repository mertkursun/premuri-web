import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useOrg } from "../../auth/orgContext";
import { usePageMeta } from "../../hooks/usePageMeta";
import { pageEnter } from "../../motion";
import { useConsoleLocation } from "../../routes/location";
import { isConsoleRole } from "../../types/org";
import { Preferences } from "../ui/Preferences";
import { RailNav } from "./RailNav";
import { RecoveryBanner } from "./RecoveryBanner";

interface AppShellProps {
  title: string;
  onSignOut: () => void;
  children: ReactNode;
}

/** Rail + top bar + content (DESIGN-CONSOLE §7 AppShell). Only the content area moves on a page change (§13.4). */
export function AppShell({ title, onSignOut, children }: AppShellProps) {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const { selected } = useOrg();
  const { path } = useConsoleLocation();
  const orgName = selected?.orgName;
  const headingRef = usePageMeta(orgName ? `${title} · ${orgName}` : title);
  if (!selected || !isConsoleRole(selected.role)) return null;
  return (
    <div className="pc-shell">
      <a className="pc-skip" href="#pc-main">
        {t("common.skip")}
      </a>
      <RailNav role={selected.role} email={email} onSignOut={onSignOut} />
      <div className="pc-shell__body">
        <header className="pc-topbar">
          <h1 className="pc-topbar__title" ref={headingRef} tabIndex={-1}>
            {title}
          </h1>
          <Preferences />
        </header>
        <main className="pc-shell__main" id="pc-main">
          <RecoveryBanner />
          <motion.div key={path} variants={pageEnter} initial="hidden" animate="shown">
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
