import { ChevronRight, Loader } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { orgCard, orgList } from "../../motion";
import type { OrgMembership } from "../../types/org";
import { TextField } from "../ui/TextField";
import { initials } from "./format";

const SEARCH_FROM = 7;

interface OrgPickerProps {
  orgs: readonly OrgMembership[];
  lastUsedOrgId: string | null;
  openingOrgId: string | null;
  onPick: (orgId: string) => void;
}

/** A list of full-width buttons (not a listbox); a search field above more than six (DESIGN-CONSOLE §8.3). */
export function OrgPicker({ orgs, lastUsedOrgId, openingOrgId, onPick }: OrgPickerProps) {
  const { t, i18n } = useTranslation("console");
  const [query, setQuery] = useState("");
  const locale = i18n.language === "en" ? "en" : "tr";
  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(locale);
    return needle ? orgs.filter((org) => org.orgName.toLocaleLowerCase(locale).includes(needle)) : orgs;
  }, [orgs, query, locale]);
  const isBusy = openingOrgId !== null;

  return (
    <div className="pc-orgs">
      {orgs.length >= SEARCH_FROM ? (
        <TextField id="org-search" label={t("org.search")} type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
      ) : null}
      {shown.length === 0 ? (
        <p className="pc-caption" role="status">
          {t("org.searchEmpty", { query: query.trim() })}{" "}
          <button type="button" className="pc-link" onClick={() => setQuery("")}>
            {t("org.clearSearch")}
          </button>
        </p>
      ) : (
        <motion.ul className="pc-orgs__list" aria-label={t("org.listLabel")} variants={orgList} initial="hidden" animate="shown">
          {shown.map((org) => {
            const isOpening = org.orgId === openingOrgId;
            return (
              <motion.li key={org.orgId} variants={orgCard}>
                <button
                  type="button"
                  className="pc-org"
                  aria-disabled={(isBusy && !isOpening) || undefined}
                  aria-busy={isOpening || undefined}
                  onClick={() => !isBusy && onPick(org.orgId)}
                >
                  <span className="pc-org__initials" aria-hidden="true">
                    {initials(org.orgName, locale)}
                  </span>
                  <span className="pc-org__text">
                    <span className="pc-org__name">{org.orgName}</span>
                    <span className="pc-caption">{t(`roles.${org.role}`)}</span>
                  </span>
                  {org.orgId === lastUsedOrgId ? <span className="pc-tag">{t("org.lastUsed")}</span> : null}
                  {isOpening ? (
                    <span className="pc-org__state">
                      <Loader className="pc-spin" size={16} aria-hidden="true" />
                      <span>{t("org.opening")}</span>
                    </span>
                  ) : (
                    <ChevronRight className="pc-org__chevron" size={18} aria-hidden="true" />
                  )}
                </button>
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </div>
  );
}
