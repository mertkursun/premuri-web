import { ClipboardList, FileText, HeartPulse, Languages, LayoutGrid, QrCode, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import Reveal from "../ui/Reveal";
import { SEA_COLOR } from "../story3d/scene/palette";
import SplitText from "../ui/SplitText";
import "./More.css";

const ITEMS: readonly { id: string; Icon: LucideIcon }[] = [
  { id: "report", Icon: ClipboardList }, { id: "documents", Icon: FileText }, { id: "health", Icon: HeartPulse },
  { id: "widget", Icon: LayoutGrid }, { id: "card", Icon: QrCode }, { id: "langs", Icon: Languages },
];

/** Cards of one row enter one after the other. */
const COLUMNS = 3;

/** The tools every area shares; what belongs to one area lives on that area's page. */
export default function More() {
  const { t } = useTranslation("story3d");
  return (
    <section className="more" id="more" aria-labelledby="more-title" style={{ ["--map-sea" as string]: SEA_COLOR }}>
      <div className="wrap more__inner">
        <Reveal as="p" className="eyebrow more__eyebrow">{t("handoff.eyebrow")}</Reveal>
        <SplitText id="more-title" className="more__title" text={t("handoff.title")} />
        <Reveal as="p" index={2} className="more__lead">{t("handoff.lead")}</Reveal>
        <ul className="more__grid">
          {ITEMS.map(({ id, Icon }, index) => (
            <Reveal as="li" key={id} index={index % COLUMNS} className="more__item" data-spot>
              <Icon size={22} aria-hidden="true" />
              <h3>{t(`more.${id}.title`)}</h3>
              <p>{t(`more.${id}.body`)}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
