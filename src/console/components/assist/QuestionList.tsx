import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AI_NS } from "../../i18n/ns";
import type { Question, QuestionGroup } from "../../lib/assist/questions";

interface QuestionListProps {
  groups: readonly QuestionGroup[];
  isLocked: boolean;
  onPick: (group: QuestionGroup, question: Question) => void;
}

/** With several kinds, two questions each until "show all". */
const PER_GROUP = 2;

export function QuestionList({ groups, isLocked, onPick }: QuestionListProps) {
  const { t } = useTranslation(AI_NS);
  const [isAll, setIsAll] = useState(false);
  const isSeveral = groups.length > 1;
  const hasMore = isSeveral && groups.some((group) => group.questions.length > PER_GROUP);
  return (
    <div className="pc-assist__questions">
      {groups.map((group) => (
        <section key={group.key}>
          <h3 className="pc-assist__group">{group.kind === "home" ? t("assist.group.home") : t(`assist.group.${group.kind}`, { name: group.facilityName ?? "" })}</h3>
          <ul>
            {(isSeveral && !isAll ? group.questions.slice(0, PER_GROUP) : group.questions).map((question) => (
              <li key={question.id}>
                <button type="button" className="pc-assist__row" aria-disabled={isLocked || undefined} onClick={() => !isLocked && onPick(group, question)}>
                  <span>{t(`assist.question.${question.id}`)}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {hasMore ? (
        <button type="button" className="pc-link pc-assist__more" aria-expanded={isAll} onClick={() => setIsAll(!isAll)}>
          {t(isAll ? "assist.less" : "assist.more")}
        </button>
      ) : null}
    </div>
  );
}
