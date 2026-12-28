import { memo } from "react";
import { useTranslation } from "react-i18next";
import OrgLine from "../components/enterprise/OrgLine";
import Emergency from "../components/sections/Emergency";
import Gallery from "../components/sections/Gallery";
import Hub from "../components/sections/Hub";
import More from "../components/sections/More";
import OrgBlock from "../components/sections/OrgBlock";
import Pricing from "../components/sections/Pricing";
import TakeDemo from "../components/sections/TakeDemo";
import Trust from "../components/sections/Trust";
import StoryView from "../components/stories/StoryView";
import type { AreaId } from "../config/areas";
import { usePageMeta } from "../hooks/usePageMeta";

/** Everything under the hub. Memoised: opening or closing a story re-renders the page shell, and none of this depends on it. */
const HomeRest = memo(function HomeRest() {
  return (
    <>
      <OrgLine place="under" />
      <More />
      <TakeDemo />
      <Emergency />
      <Gallery />
      <Trust />
      <OrgBlock />
      <Pricing />
    </>
  );
});

/**
 * The one page. Normally: the map hub (five areas, each a home on the map and the way into its story), then what they share: tools,
 * the two demos, screens, privacy, the band for organisations, plans. While a story is open the page is that story; the address stays the same.
 */
export default function HomePage({ story }: { story: AreaId | null }) {
  const { t } = useTranslation("home");
  usePageMeta(t("meta.title"), t("meta.description"));
  /* What follows the hub stays mounted while a story plays (skipped by the browser, see base.css), so coming back builds and lays out nothing. */
  return (
    <>
      {story ? <StoryView area={story} /> : <Hub />}
      <div className="homerest" data-off={story !== null}>
        <HomeRest />
      </div>
    </>
  );
}
