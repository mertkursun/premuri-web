import { useReducedMotion } from "motion/react";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { initAnalytics } from "./analytics/ga4";
import ConsentBar from "./components/consent/ConsentBar";
import LangHint from "./components/langhint/LangHint";
import WorldStage from "./components/hub/WorldStage";
import { WorldContext } from "./components/hub/worldContext";
import { HUB_ORDER } from "./components/hub/world";
import Footer from "./components/sections/Footer";
import Nav from "./components/sections/Nav";
import { useHeldStory } from "./components/stories/storyFlow";
import { hasWebGL } from "./components/story3d/webgl";
import type { AreaId } from "./config/areas";
import { typeOfPath } from "./config/enterprise";
import { ENTERPRISE_PATHS, RETIRED_PATHS, ROUTES } from "./config/site";
import { usePointerFx } from "./hooks/usePointerFx";
import { useSmoothScroll } from "./hooks/useSmoothScroll";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";
import { usePath, useRedirect, useScrollReset, useStory } from "./router/history";
import { setNoIndex } from "./seo/head";
import { pageKeyOf, stripLang } from "./seo/routes";
import { consoleHostTarget, currentHost, isConsoleHost, withoutConsolePrefix } from "./console/routes/host";
import { isConsolePath, panelRedirect } from "./console/routes/paths";

const LegalRoute = lazy(() => import("./pages/LegalRoute"));
const EnterpriseTypePage = lazy(() => import("./pages/EnterpriseTypePage"));
/* The enterprise console (/console/*) is its own chunk: the marketing pages never download it (DESIGN-CONSOLE §0). */
const ConsoleRoot = lazy(() => import("./console/ConsoleRoot"));

const LEGAL_PATHS: readonly string[] = [ROUTES.privacy, ROUTES.terms, ROUTES.kvkk, ROUTES.support, ROUTES.deleteAccount];
const isArea = (value: string | null): value is AreaId => value !== null && (HUB_ORDER as readonly string[]).includes(value);

/** /panel and /panel/* → /console (same as render.yaml); /console/* → the console; everything else → the site. */
export default function App() {
  const path = usePath();
  /* On the console host an old `/console/…` address loses its prefix; `/panel` goes where it always went. */
  const panelTarget = (isConsoleHost(currentHost()) ? withoutConsolePrefix(path) : null) ?? panelRedirect(path);
  const hostTarget = consoleHostTarget(currentHost(), path);
  useLayoutEffect(() => {
    if (hostTarget) window.location.replace(`${hostTarget}${window.location.search}${window.location.hash}`);
  }, [hostTarget]);
  useLayoutEffect(() => {
    if (!panelTarget) return;
    window.history.replaceState({}, "", `${panelTarget}${window.location.search}${window.location.hash}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [panelTarget]);
  /* The console is never a search result, on its own host or under /console (the site's pages set their own tags). */
  const isConsole = isConsolePath(path);
  useEffect(() => {
    if (isConsole) setNoIndex(true);
  }, [isConsole]);
  if (panelTarget || hostTarget) return null;
  if (isConsole) {
    return (
      <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
        <ConsoleRoot />
      </Suspense>
    );
  }
  return <SiteApp address={path} />;
}

function SiteApp({ address }: { address: string }) {
  /* Pages are matched without the language prefix: `/en/privacy` is the privacy page, in English (see src/seo/routes.ts). */
  const path = stripLang(address);
  const { t } = useTranslation();
  const isHome = path === ROUTES.home;
  /* The general address opens straight on the home-care page; the tabs there lead to the other kinds. */
  const isOrgEntry = ENTERPRISE_PATHS.includes(path);
  const orgKind = isOrgEntry ? "homeCare" : typeOfPath(path);
  /* A story is a state of the home page: it has no address of its own. */
  const opened = useStory();
  /* An interior story that is out of its house stays on the page until it has gone back in. */
  const story = useHeldStory(isHome && isArea(opened) ? opened : null);
  useRedirect(RETIRED_PATHS, ROUTES.home);
  useSmoothScroll();
  usePointerFx();
  /* Keyed by the page, not the address: switching the language keeps the place on the page. */
  useScrollReset(`${pageKeyOf(address)} ${story ?? ""}`);
  /* After the first page has set its title. Does nothing without a measurement ID or off the marketing host. */
  useEffect(() => initAnalytics(), []);
  /* One live map behind the home page and its stories, mounted here so that opening and closing a story never remounts it. */
  const isReduced = useReducedMotion();
  const [hasWorldFailed, setHasWorldFailed] = useState(false);
  const [isWorldReady, setIsWorldReady] = useState(false);
  const onWorldError = useCallback(() => setHasWorldFailed(true), []);
  const onWorldReady = useCallback(() => setIsWorldReady(true), []);
  const isLive = isHome && !isReduced && !hasWorldFailed && hasWebGL();
  const world = useMemo(() => ({ isLive, isReady: isLive && isWorldReady }), [isLive, isWorldReady]);
  /* Leaving the home page unmounts the map; the next visit starts a new one. */
  if (!isLive && isWorldReady) setIsWorldReady(false);
  return (
    <WorldContext value={world}>
      <a className="skip-link" href="#main">{t("nav.skip")}</a>
      <ConsentBar />
      <Nav hasStory={story !== null} />
      <LangHint />
      {isLive ? <WorldStage story={story} isReady={isWorldReady} onReady={onWorldReady} onError={onWorldError} /> : null}
      <main id="main">
        {isHome ? (
          <HomePage story={story} />
        ) : LEGAL_PATHS.includes(path) ? (
          <Suspense fallback={<div className="legal legal--loading" aria-busy="true" />}>
            <LegalRoute path={path} />
          </Suspense>
        ) : orgKind ? (
          <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
            <EnterpriseTypePage key={orgKind} type={orgKind} isEntry={isOrgEntry} />
          </Suspense>
        ) : RETIRED_PATHS.includes(path) ? null : (
          <NotFoundPage />
        )}
      </main>
      {story ? null : <Footer />}
    </WorldContext>
  );
}
