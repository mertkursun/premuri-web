import type { ComponentType } from "react";
import CycleScreen from "./screens/CycleScreen";
import HomeCareScreen from "./screens/HomeCareScreen";
import HomeScreen from "./screens/HomeScreen";
import MedsScreen from "./screens/MedsScreen";
import PregnancyScreen from "./screens/PregnancyScreen";
import SosScreen from "./screens/SosScreen";
import TeamScreen from "./screens/TeamScreen";
import VisitScreen from "./screens/VisitScreen";
import VitalsScreen from "./screens/VitalsScreen";

export type ScreenKey = "home" | "homeCare" | "meds" | "vitals" | "visit" | "sos" | "cycle" | "team" | "pregnancy";

/** Single place that maps a screen key to its mock app screen. */
export const SCREENS: Record<ScreenKey, ComponentType<{ live?: boolean }>> = {
  home: HomeScreen,
  homeCare: HomeCareScreen,
  meds: MedsScreen,
  vitals: VitalsScreen,
  visit: VisitScreen,
  sos: SosScreen,
  cycle: CycleScreen,
  team: TeamScreen,
  pregnancy: PregnancyScreen,
};
