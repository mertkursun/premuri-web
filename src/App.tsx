import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import Footer from "./components/sections/Footer";
import Nav from "./components/sections/Nav";
import { ROUTES } from "./config/site";
import { usePointerFx } from "./hooks/usePointerFx";
import { useSmoothScroll } from "./hooks/useSmoothScroll";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";
import { usePath, useScrollReset } from "./router/history";

const LegalRoute = lazy(() => import("./pages/LegalRoute"));

const LEGAL_PATHS: readonly string[] = [ROUTES.privacy, ROUTES.terms, ROUTES.kvkk, ROUTES.support, ROUTES.deleteAccount];

export default function App() {
  const { t } = useTranslation();
  const path = usePath();
  useSmoothScroll();
  usePointerFx();
  useScrollReset(path);
  return (
    <>
      <a className="skip-link" href="#main">{t("nav.skip")}</a>
      <Nav />
      <main id="main">
        {path === ROUTES.home ? (
          <HomePage />
        ) : LEGAL_PATHS.includes(path) ? (
          <Suspense fallback={<div className="legal legal--loading" aria-busy="true" />}>
            <LegalRoute path={path} />
          </Suspense>
        ) : (
          <NotFoundPage />
        )}
      </main>
      <Footer />
    </>
  );
}
