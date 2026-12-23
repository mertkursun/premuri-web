import { Check, Copy, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TotpEnrollment } from "../../services/auth";
import { groupKey } from "./format";
import { useCopy } from "./useCopy";

/** QR on a white tile in every theme, the setup key and an otpauth:// link (DESIGN-CONSOLE §8.2 K1). */
export function QrPanel({ enrollment }: { enrollment: TotpEnrollment }) {
  const { t } = useTranslation("console");
  const { isCopied, copy } = useCopy();
  return (
    <div className="pc-qr">
      <div className="pc-qr__tile">
        <img src={enrollment.qrCode} width={176} height={176} alt={t("setup.qrAlt")} decoding="async" />
      </div>
      <div className="pc-qr__side">
        <p className="pc-caption">{t("setup.cantScan")}</p>
        <p className="pc-qr__key pc-num" aria-label={t("setup.keyLabel")}>
          {groupKey(enrollment.secret)}
        </p>
        <button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void copy(enrollment.secret)}>
          {isCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{isCopied ? t("common.copied") : t("common.copy")}</span>
        </button>
        <span className="visually-hidden" role="status">
          {isCopied ? t("setup.keyCopied") : ""}
        </span>
        <a className="pc-link" href={enrollment.uri}>
          <span>{t("setup.openInManager")}</span>
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
