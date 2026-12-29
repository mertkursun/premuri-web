import { Menu } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Drawer } from "../../console/components/ui/Drawer";
import { DRAWER_MENU } from "../../console/lib/breakpoints";
import { pageEnter } from "../../console/motion";
import { useMedia } from "../../hooks/useMedia";
import { useLocationParts } from "../router";
import { AccountMenu } from "./AccountMenu";
import { Rail } from "./Rail";
import { ThemeButton } from "./ThemeButton";

interface ShellProps {
  title: string;
  /** The rail entry that is current. */
  section: string;
  email: string;
  onSignOut: () => void;
  children: ReactNode;
}

/** The console's shell (AppShell): rail, top bar and content; in a narrow window the rail is a drawer. */
export function Shell({ title, section, email, onSignOut, children }: ShellProps) {
  const { t } = useTranslation();
  const { path } = useLocationParts();
  const isNarrow = useMedia(DRAWER_MENU);
  /* The address the menu was opened on: a change of it closes the menu. */
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const isMenuOpen = isNarrow && menuAt === path;
  const closeMenu = () => setMenuAt(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} · ${t("brand.name")} ${t("brand.product")}`;
  }, [title, t]);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [path]);
  return (
    <div className="pc-shell">
      <a className="pc-skip" href="#pc-main">{t("common.skip")}</a>
      {isNarrow ? (
        <Drawer side="top" isOpen={isMenuOpen} label={t("nav.menu")} onClose={closeMenu}>
          <Rail section={section} onClose={closeMenu} />
        </Drawer>
      ) : (
        <Rail section={section} />
      )}
      <div className="pc-shell__body">
        <header className="pc-topbar">
          {isNarrow ? (
            <button type="button" className="pc-icon-btn" aria-label={t("nav.menu")} aria-haspopup="dialog" aria-expanded={isMenuOpen} onClick={() => setMenuAt(path)}>
              <Menu size={20} aria-hidden="true" />
            </button>
          ) : null}
          <h1 id="pc-title" className="pc-topbar__title" ref={headingRef} tabIndex={-1}>{title}</h1>
          <div className="pc-topbar__end">
            <ThemeButton />
            <AccountMenu email={email} onSignOut={onSignOut} />
          </div>
        </header>
        <main className="pc-shell__main" id="pc-main">
          <motion.div key={path} variants={pageEnter} initial="hidden" animate="shown">{children}</motion.div>
        </main>
      </div>
    </div>
  );
}
