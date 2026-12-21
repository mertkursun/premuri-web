import BabyLogScreen from "../../phone/screens/BabyLogScreen";

export { default as BabyTasksScreen } from "../../phone/screens/BabyTasksScreen";
export { default as BabyVisitScreen } from "../../phone/screens/BabyVisitScreen";

/** The daily care screen on the day of the first bowl: the solid food row and the care note about it. Ships with the baby story's chunk. */
export function BabySolidScreen() {
  return <BabyLogScreen moment="firstBowl" />;
}
