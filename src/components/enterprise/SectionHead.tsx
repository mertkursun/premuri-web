import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";

interface SectionHeadProps {
  /** Id of the heading; the section points at it. */
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
}

/** Eyebrow, heading and optional lead of a section on the pages for organisations. */
export default function SectionHead({ id, eyebrow, title, lead }: SectionHeadProps) {
  return (
    <>
      <Reveal as="p" className="eyebrow ent__eyebrow">{eyebrow}</Reveal>
      <SplitText id={id} className="ent__title" text={title} />
      {lead ? <Reveal as="p" index={2} className="ent__lead">{lead}</Reveal> : null}
    </>
  );
}
