import { useTranslation } from "react-i18next";
import { Notice } from "../ui/Notice";

/** No file was made although the read is already in the audit log; the print view carries the same numbers. */
export function PdfFailed({ onPrint }: { onPrint: () => void }) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-noprint">
      <Notice tone="error" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={onPrint}>{t("reports.print")}</button>}>
        {t("reports.pdfFailed")}
      </Notice>
    </div>
  );
}
