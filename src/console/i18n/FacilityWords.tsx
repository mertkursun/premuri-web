import { useMemo, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { useIsFacilityRail } from "../hooks/facility/useOrgMix";
import { facilityWordsOf } from "./facilityWordsOf";

/**
 * The one place that decides the console's vocabulary. An organisation that runs a facility only (care home, nursing
 * home) reads "resident" and "staff" on the shared pages; every other organisation, and a home-care page opened by its
 * address, reads the texts unchanged. Components keep calling `useTranslation("console")` and know nothing of this.
 */
export function FacilityWords({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const isFacility = useIsFacilityRail();
  const words = useMemo(() => (isFacility ? facilityWordsOf(i18n) : i18n), [i18n, isFacility]);
  return <I18nextProvider i18n={words}>{children}</I18nextProvider>;
}
