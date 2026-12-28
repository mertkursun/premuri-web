import { Menu } from "lucide-react";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { useOrg } from "../../auth/orgContext";
import { useMedia } from "../../../hooks/useMedia";
import { useLiveAlerts } from "../../hooks/liveContext";
import { usePageMeta } from "../../hooks/usePageMeta";
import { countByStatus } from "../../lib/alertsModel";
import { DRAWER_MENU } from "../../lib/breakpoints";
import { pageEnter } from "../../motion";
import { useConsoleLocation } from "../../routes/location";
import { isConsoleRole } from "../../types/org";
import { AssistButton } from "../assist/AssistButton";
import { Drawer } from "../ui/Drawer";
import { FlashToast } from "../ui/FlashToast";
import { NotifyCenter } from "../notify/NotifyCenter";
import { AccountMenu } from "./AccountMenu";
import { DemoBanner } from "./DemoBanner";
import { RailNav } from "./RailNav";
import { RecoveryBanner } from "./RecoveryBanner";
import { ShortcutsHelp } from "./ShortcutsHelp";

interface AppShellProps {
  title: string;
  onSignOut: () => void;
  children: ReactNode;
}

/** Rail + top bar + content (DESIGN-CONSOLE §7 AppShell); below 1024 px the rail is a drawer behind the menu button. Only the content area moves on a page change (§13.4). */
export function AppShell({ title, onSignOut, children }: AppShellProps) {
  const { t } = useTranslation("console");
  const { email } = useAuth();
  const { selected } = useOrg();
  const { path, href } = useConsoleLocation();
  const isNarrow = useMedia(DRAWER_MENU);
  /* The address and organization the menu was opened on: any change of them closes it. */
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const place = `${selected?.orgId} ${href}`;
  const isMenuOpen = isNarrow && menuAt === place;
  const closeMenu = () => setMenuAt(null);
  const orgName = selected?.orgName;
  const openAlerts = countByStatus(useLiveAlerts().alerts ?? [], "open");
  const namedTitle = orgName ? `${title} · ${orgName}` : title;
  /* A demo organization is marked in the tab too: "Demo · …" (§14.13 G63). */
  const pageTitle = selected?.isDemo ? `${t("shell.demo.mark")} · ${namedTitle}` : namedTitle;
  const headingRef = usePageMeta(openAlerts > 0 ? `(${openAlerts}) ${pageTitle}` : pageTitle, { focusKey: path });
  if (!selected || !isConsoleRole(selected.role)) return null;
  const rail = { role: selected.role, openAlerts };
  return (
    <div className="pc-shell">
      <a className="pc-skip" href="#pc-main">
        {t("common.skip")}
      </a>
      {isNarrow ? (
        <Drawer side="top" isOpen={isMenuOpen} label={t("shell.menu")} onClose={closeMenu}>
          <RailNav {...rail} onClose={closeMenu} />
        </Drawer>
      ) : (
        <RailNav {...rail} />
      )}
      <div className="pc-shell__body">
        <header className="pc-topbar">
          {isNarrow ? (
            <button type="button" className="pc-icon-btn" aria-label={t("shell.menu")} aria-haspopup="dialog" aria-expanded={isMenuOpen} onClick={() => setMenuAt(place)}>
              <Menu size={20} aria-hidden="true" />
            </button>
          ) : null}
          <h1 id="pc-title" className="pc-topbar__title" ref={headingRef} tabIndex={-1}>
            {title}
          </h1>
          <div className="pc-topbar__end">
            <AssistButton />
            <NotifyCenter />
            <AccountMenu email={email} onSignOut={onSignOut} />
          </div>
        </header>
        <main className="pc-shell__main" id="pc-main">
          <DemoBanner />
          <RecoveryBanner />
          <motion.div key={path} variants={pageEnter} initial="hidden" animate="shown">
            {children}
          </motion.div>
        </main>
        <FlashToast />
        <ShortcutsHelp />
      </div>
    </div>
  );
}
