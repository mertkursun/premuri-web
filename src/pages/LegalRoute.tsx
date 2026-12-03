import { ROUTES } from "../config/site";
import LegalPage from "../components/legal/LegalPage";

const NS: Record<string, string> = {
  [ROUTES.privacy]: "privacy",
  [ROUTES.terms]: "terms",
  [ROUTES.kvkk]: "kvkk",
  [ROUTES.support]: "support",
  [ROUTES.deleteAccount]: "deleteAccount",
};

export default function LegalRoute({ path }: { path: string }) {
  return <LegalPage ns={NS[path]} />;
}
