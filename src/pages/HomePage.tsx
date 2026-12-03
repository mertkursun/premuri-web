import { useTranslation } from "react-i18next";
import DayStory from "../components/story/DayStory";
import Details from "../components/sections/Details";
import Emergency from "../components/sections/Emergency";
import Gallery from "../components/sections/Gallery";
import Hero from "../components/sections/Hero";
import Pricing from "../components/sections/Pricing";
import TakeDemo from "../components/sections/TakeDemo";
import Trust from "../components/sections/Trust";
import ScrollClock from "../components/ui/ScrollClock";
import { usePageMeta } from "../hooks/usePageMeta";

export default function HomePage() {
  const { t } = useTranslation("home");
  usePageMeta(t("meta.title"), t("meta.description"));
  return (
    <>
      <ScrollClock />
      <Hero />
      <DayStory />
      <Details />
      <TakeDemo />
      <Emergency />
      <Gallery />
      <Trust />
      <Pricing />
    </>
  );
}
