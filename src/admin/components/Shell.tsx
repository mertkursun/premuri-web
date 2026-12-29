import { Building2, Activity, Clock, Coins, CreditCard, FileCheck, Smartphone, ToggleLeft, TrendingUp, Inbox, LayoutDashboard, LogOut, Megaphone, ReceiptText, ScrollText, UserSearch } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../../console/components/auth/LogoMark";
import { Link } from "./Link";

const NAV = [
  {
    heading: "nav.work",
    items: [
      { href: "/", label: "nav.overview", icon: LayoutDashboard },
      { href: "/kurumlar", label: "nav.orgs", icon: Building2 },
      { href: "/basvurular", label: "nav.leads", icon: Inbox },
      { href: "/tahsilat", label: "nav.billing", icon: ReceiptText },
      { href: "/basvurular-kvkk", label: "nav.privacy", icon: FileCheck },
      { href: "/buyume", label: "nav.growth", icon: TrendingUp },
    ],
  },
  {
    heading: "nav.individual",
    items: [
      { href: "/kullanicilar", label: "nav.users", icon: UserSearch },
      { href: "/abonelikler", label: "nav.subs", icon: CreditCard },
      { href: "/bekleyen", label: "nav.pending", icon: Clock },
      { href: "/kampanyalar", label: "nav.campaigns", icon: Megaphone },
    ],
  },
  {
    heading: "nav.system",
    items: [
      { href: "/sistem", label: "nav.health", icon: Activity },
      { href: "/maliyet", label: "nav.costs", icon: Coins },
      { href: "/anahtarlar", label: "nav.flags", icon: ToggleLeft },
      { href: "/surumler", label: "nav.versions", icon: Smartphone },
    ],
  },
  { heading: "nav.security", items: [{ href: "/kayit", label: "nav.audit", icon: ScrollText }] },
];

interface ShellProps {
  title: string;
  /** The rail entry that is current. */
  section: string;
  email: string;
  onSignOut: () => void;
  children: ReactNode;
}

/** The console's rail and top bar. */
export function Shell({ title, section, email, onSignOut, children }: ShellProps) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${title} · ${t("brand.name")} ${t("brand.product")}`;
  }, [title, t]);
  return (
    <div className="pc-shell">
      <a className="pc-skip" href="#pc-main">{t("common.skip")}</a>
      <aside className="pc-rail">
        <div className="pc-rail__brand">
          <LogoMark size={28} />
          <span className="pc-wordmark">
            {t("brand.name")} <span className="pc-wordmark__product">{t("brand.product")}</span>
          </span>
        </div>
        <nav className="pc-rail__nav" aria-label={t("nav.menu")}>
          {NAV.map((group) => (
            <div className="pc-rail__section" key={group.heading}>
              <p className="pc-rail__heading">{t(group.heading)}</p>
              <ul>
                {group.items.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link className="pc-rail__item" href={href} aria-current={href === section ? "page" : undefined}>
                      <span className="pc-rail__indicator" aria-hidden="true" />
                      <Icon size={18} aria-hidden="true" />
                      <span>{t(label)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="pc-shell__body">
        <header className="pc-topbar">
          <h1 className="pc-topbar__title">{title}</h1>
          <div className="pc-topbar__end">
            <span className="pc-caption">{email}</span>
            <button type="button" className="pc-btn pc-btn--ghost pc-btn--sm" onClick={onSignOut}>
              <LogOut size={16} aria-hidden="true" />
              <span>{t("common.signOut")}</span>
            </button>
          </div>
        </header>
        <main className="pc-shell__main" id="pc-main">{children}</main>
      </div>
    </div>
  );
}
