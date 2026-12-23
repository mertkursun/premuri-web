import { ArrowLeft } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { ConsoleLink } from "../../routes/Redirect";

interface StepHeaderProps {
  title: string;
  headingRef: Ref<HTMLHeadingElement>;
  lead?: ReactNode;
  /** Small line above the title (account e-mail or "Adım 1 / 2 · …"). */
  eyebrow?: ReactNode;
  back?: { to: string; label: string; onClick?: () => void };
}

/** Back link + step label + `h1` (focus target, `tabIndex=-1`) + description (DESIGN-CONSOLE §7 StepHeader). */
export function StepHeader({ title, headingRef, lead, eyebrow, back }: StepHeaderProps) {
  return (
    <header className="pc-step__head">
      {back ? (
        <ConsoleLink className="pc-link pc-step__back" to={back.to} onClick={back.onClick}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{back.label}</span>
        </ConsoleLink>
      ) : null}
      {eyebrow ? <p className="pc-step__eyebrow">{eyebrow}</p> : null}
      <h1 className="pc-step__title" ref={headingRef} tabIndex={-1}>
        {title}
      </h1>
      {lead ? <p className="pc-step__lead">{lead}</p> : null}
    </header>
  );
}
