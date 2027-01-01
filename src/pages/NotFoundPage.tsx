import { useTranslation } from "react-i18next";
import { ROUTES } from "../config/site";
import { usePageMeta } from "../hooks/usePageMeta";
import { Link } from "../router/Link";
import BrandRing from "../components/ui/BrandRing";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  const { t } = useTranslation();
  /* Render answers 200 for an unknown address, so the page itself says that it is not one to index. */
  usePageMeta(t("notFound.title"), t("notFound.body"), true);
  return (
    <section className="nf">
      <BrandRing className="nf__ring" />
      <h1>{t("notFound.title")}</h1>
      <p>{t("notFound.body")}</p>
      <Link to={ROUTES.home} className="nf__link">{t("notFound.back")}</Link>
    </section>
  );
}
