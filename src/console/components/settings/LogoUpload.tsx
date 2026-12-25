import { CircleAlert, Loader } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../auth/orgContext";
import { useLogoActions, useLogoImage } from "../../hooks/useOrgLogo";
import { LOGO_ACCEPT, LOGO_MAX_BYTES, LOGO_MIN_WIDTH_PX } from "../../lib/logoModel";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { OrgErrorNotice } from "../ui/states";

const LIMITS = { size: LOGO_MAX_BYTES / 1024, width: LOGO_MIN_WIDTH_PX } as const;

/** What the preview box holds while there is no picture: a spinner while it is read (§14.0), a retry when the read failed, or "no logo". */
function LogoPlaceholder({ image }: { image: ReturnType<typeof useLogoImage> }) {
  const { t } = useTranslation("console");
  if (image.isLoading) {
    return (
      <>
        <p className="pc-sr" role="status">{t("common.loading")}</p>
        <Loader className="pc-spin pc-loading__icon" size={24} aria-hidden="true" />
      </>
    );
  }
  if (image.url) return null;
  if (!image.hasLogo) return <span className="pc-caption">{t("settings.org.logo.none")}</span>;
  return (
    <>
      <span className="pc-caption" role="status">{t("settings.org.logo.unavailable")}</span>
      <Button variant="outline" size="sm" onClick={image.retry}>{t("common.retry")}</Button>
    </>
  );
}

/**
 * Settings › organization details › logo (gap plan G57, DESIGN-CONSOLE §14.13). The owner uploads, replaces and removes;
 * a manager or coordinator sees the logo and no controls. An organization without a logo shows nothing to them.
 */
export function LogoUpload({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation("console");
  const orgName = useOrg().selected?.orgName ?? "";
  const image = useLogoImage();
  const { upload, remove, problem, error, isPending, reset } = useLogoActions();
  const input = useRef<HTMLInputElement>(null);
  const [isAsking, setIsAsking] = useState(false);
  if (!canEdit && !image.hasLogo) return null;
  const closeAsk = () => {
    reset();
    setIsAsking(false);
  };
  const confirmRemove = async () => {
    if (await remove()) setIsAsking(false);
  };
  return (
    <div className="pc-logo" role="group" aria-labelledby="org-logo-title">
      <h3 className="pc-logo__title" id="org-logo-title">{t("settings.org.logo.title")}</h3>
      <div className="pc-logo__row">
        <div className={image.url && !image.isLoading ? "pc-logo__box pc-logo__box--filled" : "pc-logo__box"}>
          {image.url && !image.isLoading ? <img className="pc-logo__img" src={image.url} alt={orgName} decoding="async" /> : null}
          <LogoPlaceholder image={image} />
        </div>
        {canEdit ? (
          <div className="pc-logo__side">
            <p className="pc-caption" id="org-logo-hint">{t("settings.org.logo.hint", LIMITS)}</p>
            <div className="pc-actions">
              <Button variant="soft" isLoading={isPending && !isAsking} aria-describedby={problem ? "org-logo-hint org-logo-error" : "org-logo-hint"} onClick={() => input.current?.click()}>
                {t(image.hasLogo ? "settings.org.logo.replace" : "settings.org.logo.upload")}
              </Button>
              {image.hasLogo ? <Button variant="ghost" disabled={isPending} onClick={() => setIsAsking(true)}>{t("settings.org.logo.remove")}</Button> : null}
            </div>
            <input
              ref={input}
              id="org-logo-file"
              type="file"
              hidden
              accept={LOGO_ACCEPT}
              aria-label={t("settings.org.logo.file")}
              onChange={(event) => {
                const file = event.target.files?.[0];
                /* The same file can be chosen again after a refusal. */
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
            {problem ? (
              <p className="pc-field__error" id="org-logo-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span>{t(`settings.org.logo.error.${problem}`, LIMITS)}</span>
              </p>
            ) : null}
            {error && !isAsking ? <OrgErrorNotice error={error} /> : null}
          </div>
        ) : null}
      </div>
      {isAsking ? (
        <Dialog title={t("settings.org.logo.removeTitle")} onClose={closeAsk} isLocked={isPending}>
          <p>{t("settings.org.logo.removeBody")}</p>
          {error ? <OrgErrorNotice error={error} /> : null}
          <div className="pc-dialog__actions">
            <Button variant="ghost" disabled={isPending} onClick={closeAsk}>{t("common.cancel")}</Button>
            <Button variant="danger" isLoading={isPending} onClick={() => void confirmRemove()}>{t("settings.org.logo.remove")}</Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}
