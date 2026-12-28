import { useTranslation } from "react-i18next";
import { shotImage, type ShotId } from "../../config/enterpriseShots";

interface ShotImageProps {
  id: ShotId;
  alt: string;
  /** On the first screen: fetched at once instead of when it comes near. */
  isFirst?: boolean;
}

/** One real screen, in the visitor's language where there is one, with its size declared, so nothing moves when it arrives. */
export default function ShotImage({ id, alt, isFirst = false }: ShotImageProps) {
  const { i18n } = useTranslation();
  return <img {...shotImage(id, i18n.language)} alt={alt} className="entshot" decoding="async" loading={isFirst ? "eager" : "lazy"} fetchPriority={isFirst ? "high" : undefined} />;
}
