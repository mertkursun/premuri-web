import type { ComponentType } from "react";
import BabyLogScreen from "./screens/BabyLogScreen";
import BabyVoiceScreen from "./screens/BabyVoiceScreen";
import CardScreen from "./screens/CardScreen";
import CheckinScreen from "./screens/CheckinScreen";
import CycleScreen from "./screens/CycleScreen";
import DutyScreen from "./screens/DutyScreen";
import FeverScreen from "./screens/FeverScreen";
import FeedScreen from "./screens/FeedScreen";
import GrowthScreen from "./screens/GrowthScreen";
import HomeCareScreen from "./screens/HomeCareScreen";
import HomeScreen from "./screens/HomeScreen";
import LabScreen from "./screens/LabScreen";
import MedPhotoScreen from "./screens/MedPhotoScreen";
import PregnancyScreen from "./screens/PregnancyScreen";
import ReportScreen from "./screens/ReportScreen";
import SplashScreen from "./screens/SplashScreen";
import VaccinesScreen from "./screens/VaccinesScreen";
import VisitScreen from "./screens/VisitScreen";
import VitalsScreen from "./screens/VitalsScreen";

export type ScreenKey =
  | "home" | "homeCare" | "vitals" | "cycle" | "pregnancy"
  | "feed" | "medPhoto" | "babyLog" | "report" | "vaccines" | "duty" | "checkin" | "visit" | "splash" | "lab" | "card"
  | "medPhotoSolo" | "visitSolo" | "reportSolo"
  | "babyVoice" | "babyLogNight" | "babyLogMorning" | "babyLogNoon" | "growth" | "babyFever";

/** Single place that maps a screen key to its mock app screen. */
export const SCREENS: Record<ScreenKey, ComponentType<{ live?: boolean }>> = {
  home: HomeScreen,
  homeCare: HomeCareScreen,
  vitals: VitalsScreen,
  cycle: CycleScreen,
  pregnancy: PregnancyScreen,
  feed: FeedScreen,
  medPhoto: MedPhotoScreen,
  babyLog: BabyLogScreen,
  report: ReportScreen,
  vaccines: VaccinesScreen,
  duty: DutyScreen,
  checkin: CheckinScreen,
  visit: VisitScreen,
  splash: SplashScreen,
  lab: LabScreen,
  card: CardScreen,
  /* The same screens in a personal account (blue accent instead of the care group's violet). */
  medPhotoSolo: (props) => <MedPhotoScreen {...props} space="personal" />,
  visitSolo: (props) => <VisitScreen {...props} space="personal" />,
  reportSolo: (props) => <ReportScreen {...props} space="personal" />,
  babyVoice: BabyVoiceScreen,
  growth: GrowthScreen,
  babyFever: FeverScreen,
  /* The daily care screen at three hours of the baby story. */
  babyLogNight: () => <BabyLogScreen moment="night" />,
  babyLogMorning: () => <BabyLogScreen moment="morning" />,
  babyLogNoon: () => <BabyLogScreen moment="noon" />,
};
