import { useTranslation } from "react-i18next";
import { ROUTES } from "../../../config/site";
import { siteHref } from "../../routes/host";

/** "Gizlilik · KVKK · Koşullar": the site's legal pages (DESIGN-CONSOLE §8.1). */
export function LegalLinks() {
  const { t } = useTranslation("console");
  const links = [
    { href: ROUTES.privacy, label: t("login.legalPrivacy") },
    { href: ROUTES.kvkk, label: t("login.legalKvkk") },
    { href: ROUTES.terms, label: t("login.legalTerms") },
  ];
  return (
    <nav className="pc-legal" aria-label={t("login.legalNav")}>
      {links.map((link) => (
        <a key={link.href} className="pc-link pc-link--muted" href={siteHref(link.href)}>
          {link.label}
        </a>
      ))}
    </nav>
  );
}
