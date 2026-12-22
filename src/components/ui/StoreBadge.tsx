import { useTranslation } from "react-i18next";
import { APP_STORE_URL, GOOGLE_PLAY_URL } from "../../config/site";
import { AppleLogo, GooglePlayLogo } from "./StoreLogos";
import "./StoreBadge.css";

type Tone = "dark" | "light";
type Platform = "apple" | "google";

interface BadgeProps {
  tone: Tone;
  platform: Platform;
}

const LOGO_SIZE = 26;

/** One store button; while its URL is empty it is a "coming soon" badge, not a link. */
function Badge({ tone, platform }: BadgeProps) {
  const { t } = useTranslation();
  const isApple = platform === "apple";
  const url = isApple ? APP_STORE_URL : GOOGLE_PLAY_URL;
  const isLive = url !== "";
  const small = isLive ? t(isApple ? "store.download" : "store.playDownload") : t("store.soon");
  const label = isApple
    ? t(isLive ? "store.aria" : "store.soonAria")
    : t(isLive ? "store.playAria" : "store.playSoonAria");
  const content = (
    <>
      {isApple ? <AppleLogo size={LOGO_SIZE} /> : <GooglePlayLogo size={LOGO_SIZE - 2} />}
      <span className="store__text">
        <span className="store__small">{small}</span>
        <span className="store__big">{isApple ? "App Store" : "Google Play"}</span>
      </span>
    </>
  );
  const cls = `store store--${tone}`;
  return isLive ? (
    <a className={cls} href={url} aria-label={label}>{content}</a>
  ) : (
    <span className={`${cls} store--soon`} role="img" aria-label={label}>{content}</span>
  );
}

interface StoreBadgeProps {
  tone?: Tone;
}

/** App Store + Google Play buttons side by side. */
export default function StoreBadge({ tone = "dark" }: StoreBadgeProps) {
  const { t } = useTranslation();
  return (
    <span className="stores" role="group" aria-label={t("store.group")}>
      <Badge tone={tone} platform="apple" />
      <Badge tone={tone} platform="google" />
    </span>
  );
}
