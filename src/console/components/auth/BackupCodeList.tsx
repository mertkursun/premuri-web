import { Check, Copy, Download, Printer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { backupFileText } from "./format";
import { useCopy } from "./useCopy";

/** Ten codes in two columns with download, copy and print (DESIGN-CONSOLE §8.2 K2). Print shows only this box. */
export function BackupCodeList({ codes, email }: { codes: readonly string[]; email: string }) {
  const { t } = useTranslation("console");
  const { isCopied, copy } = useCopy();
  const text = backupFileText(codes, { header: t("backup.fileHeader"), account: t("backup.fileAccount", { email }), note: t("backup.fileNote") });
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = t("backup.fileName");
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="pc-codes">
      <ol className="pc-codes__list pc-num" aria-label={t("backup.listLabel")} data-print-only="">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="pc-codes__actions">
        <button type="button" className="pc-btn pc-btn--outline pc-btn--sm" onClick={download}>
          <Download size={16} aria-hidden="true" />
          <span>{t("backup.download")}</span>
        </button>
        <button type="button" className="pc-btn pc-btn--outline pc-btn--sm" onClick={() => void copy(text)}>
          {isCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{isCopied ? t("common.copied") : t("backup.copy")}</span>
        </button>
        <button type="button" className="pc-btn pc-btn--outline pc-btn--sm" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" />
          <span>{t("backup.print")}</span>
        </button>
        <span className="visually-hidden" role="status">
          {isCopied ? t("backup.copiedStatus") : ""}
        </span>
      </div>
    </div>
  );
}
