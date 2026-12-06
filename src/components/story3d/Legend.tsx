import { useTranslation } from "react-i18next";

/** Says what the coloured mark in the scene is; colour is never the only cue because it is named. */
export default function Legend({ ns = "story3d" }: { ns?: string }) {
  const { t } = useTranslation(ns);
  return <p className="s3d__legend"><span className="s3d__swatch" aria-hidden="true" />{t("legend.thread")}</p>;
}
