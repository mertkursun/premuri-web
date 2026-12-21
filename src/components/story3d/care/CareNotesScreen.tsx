import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AppShell, Avatar, StackHeader } from "../../phone/app/kit";
import "../../phone/screens/story.css";
import "./careScreens.css";

/** Who wrote each note (avatar colour slot) and its i18n key; newest first. */
const NOTES: readonly { who: "selin" | "mehmet"; slot: number; key: string }[] = [
  { who: "selin", slot: 2, key: "n1" },
  { who: "selin", slot: 2, key: "n2" },
  { who: "mehmet", slot: 1, key: "n3" },
];

/** Care notes (app/care-notes, CareNoteCard): author, day, a three-line preview. `live`: the caregiver's note of the day comes in on top. */
export default function CareNotesScreen({ live = false }: { live?: boolean }) {
  const { t } = useTranslation("screens");
  return (
    <AppShell space="care">
      <StackHeader title={t("careNotes.title")} trailing={Plus} />
      {NOTES.map(({ who, slot, key }, index) => (
        <div key={key} className={index === 0 && live ? "a-card c-note t-new" : "a-card c-note"}>
          <span className="app__row">
            <Avatar name={t(`careNotes.${who}`)} slot={slot} />
            <span className="app__grow t-line">
              <span className="app__strong">{t(`careNotes.${who}`)}</span>
              <span className="app__caption">{t(`careNotes.${key}When`)}</span>
            </span>
          </span>
          <span className="c-note__text">{t(`careNotes.${key}`)}</span>
        </div>
      ))}
    </AppShell>
  );
}
