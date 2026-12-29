import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../console/components/ui/Button";
import { TotpForm } from "./auth/TotpForm";
import { useGate } from "./auth/useGate";
import { Loading } from "./components/states";
import { PasswordStep } from "./routes/login/PasswordStep";
import { LoginLayout } from "./routes/login/LoginLayout";
import { SignedIn } from "./SignedIn";

function Message({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <LoginLayout>
      <div className="pc-step">
        <div className="pc-step__head">
          <h1 className="pc-step__title">{title}</h1>
          <p className="pc-step__lead">{body}</p>
        </div>
        {action}
      </div>
    </LoginLayout>
  );
}

export function AdminApp() {
  const { t } = useTranslation();
  const { gate, refresh, leave } = useGate();

  useEffect(() => {
    if (gate.step === "email") window.history.replaceState(null, "", "/giris");
    if (gate.step === "ready" && window.location.pathname === "/giris") window.history.replaceState(null, "", "/");
  }, [gate.step]);

  const signOutLink = <button type="button" className="pc-link pc-link--muted" onClick={() => leave(null)}>{t("common.signOut")}</button>;

  switch (gate.step) {
    case "loading":
      return <Loading />;
    case "ready":
      return <SignedIn admin={gate.admin} onLeave={leave} />;
    case "email":
      return (
        <LoginLayout>
          <PasswordStep notice={gate.notice ? t(`notice.${gate.notice}`) : null} onVerified={refresh} />
        </LoginLayout>
      );
    case "totp":
      return (
        <LoginLayout>
          <div className="pc-step">
            <h1 className="pc-step__title">{t("totp.title")}</h1>
            <TotpForm onVerified={refresh} secondary={signOutLink} />
          </div>
        </LoginLayout>
      );
    case "closed":
      return <Message title={t("closed.title")} body={t("closed.body")} action={signOutLink} />;
    case "denied":
      return <Message title={t("denied.title")} body={t("denied.body")} action={signOutLink} />;
    case "config":
      return <Message title={t("login.title")} body={t("error.config")} />;
    case "error":
      return <Message title={t("login.title")} body={t(`error.${gate.kind}`)} action={<Button variant="outline" onClick={refresh}>{t("common.retry")}</Button>} />;
  }
}
