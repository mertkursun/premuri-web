import VisitScreen from "../../phone/screens/VisitScreen";

/** The care story's appointment: your sibling recorded it (the shared screen names the personal story's user). */
export default function VisitCareScreen({ live = false }: { live?: boolean }) {
  return <VisitScreen live={live} recorderKey="visit.audioBySibling" />;
}
