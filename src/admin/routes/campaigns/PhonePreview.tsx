import { useTranslation } from "react-i18next";
import type { Draft, Language } from "./model";
import { LANGUAGES } from "./model";

/** How each language's notification reads on a lock screen. */
export function PhonePreview({ texts }: { texts: Draft["texts"] }) {
  const { t } = useTranslation();
  const written = LANGUAGES.filter((language: Language) => texts[language]?.title || texts[language]?.body);
  if (written.length === 0) return null;
  return (
    <ul className="pc-phones" aria-label={t("campaigns.preview.phone")}>
      {written.map((language) => (
        <li key={language} className="pc-phone" lang={language}>
          <span className="pc-phone__app">{`Premuri · ${t(`campaigns.languages.${language}`)}`}</span>
          <strong className="pc-phone__title">{texts[language]?.title}</strong>
          <span className="pc-phone__body">{texts[language]?.body}</span>
        </li>
      ))}
    </ul>
  );
}
