import HomeScreen from "./HomeScreen";

/** The care group's view of the home dashboard (violet space, "swipe to give"). */
export default function HomeCareScreen({ live }: { live?: boolean }) {
  return <HomeScreen live={live} space="care" />;
}
