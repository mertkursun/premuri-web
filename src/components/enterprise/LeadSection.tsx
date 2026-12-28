import { useTranslation } from "react-i18next";
import { LEAD_ID, TYPE_ORG, type EnterpriseType } from "../../config/enterprise";
import DemoLink from "./DemoLink";
import LeadForm from "./LeadForm";
import SectionHead from "./SectionHead";

interface LeadSectionProps {
  title: string;
  /** The kind of organisation whose page this is: chosen in the form beforehand, and it decides whether the demo stands beside it. */
  type?: EnterpriseType;
}

/** The request form with its heading, at the foot of every page for organisations. */
export default function LeadSection({ title, type }: LeadSectionProps) {
  const { t } = useTranslation("enterprise");
  return (
    <section className="ent__section" id={LEAD_ID} aria-labelledby="ent-lead">
      <div className="wrap ent__leadwrap">
        <div>
          <SectionHead id="ent-lead" eyebrow={t("lead.eyebrow")} title={title} lead={t("lead.body")} />
          {type ? <div className="ent__actions"><DemoLink variant="button" type={type} /></div> : null}
        </div>
        <LeadForm orgType={type ? TYPE_ORG[type] : undefined} />
      </div>
    </section>
  );
}
