import PregnancyScreen from "../../../phone/screens/PregnancyScreen";

/** The pregnancy overview in the due week: what the phone shows at the last stop, where the dial has reached 40. */
export default function PregnancyTermScreen({ live }: { live?: boolean }) {
  return <PregnancyScreen live={live} variant="term" />;
}
