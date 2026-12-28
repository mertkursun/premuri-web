import { CircleHelp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "../../auth/orgContext";
import { useAssist } from "../../hooks/useAssist";
import { AI_NS } from "../../i18n/ns";
import { useConsoleLocation } from "../../routes/location";
import { AiConsentDialog } from "../ai/AiConsentDialog";
import { Button } from "../ui/Button";
import { Drawer } from "../ui/Drawer";
import { AssistPanel, type AssistPane } from "./AssistPanel";

/** The pane last looked at in this session. */
let lastPane: AssistPane = "ask";

/**
 * "Yardımcı" (DESIGN-CONSOLE-AI-2 §2): one button in the top bar, both features in one side panel. Not drawn until
 * one of them is released.
 */
export function AssistButton() {
  const { t } = useTranslation(AI_NS);
  const { selectedOrgId } = useOrg();
  const { path } = useConsoleLocation();
  const assist = useAssist();
  /* The page and organisation the panel was opened on: any change of them closes it. */
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [consent, setConsent] = useState<{ pane: AssistPane; then: () => void } | null>(null);
  const place = `${selectedOrgId} ${path}`;
  const isOpen = openedOn === place;
  if (!assist.state || (!assist.hasAsk && !assist.hasHelp)) return null;
  const close = () => {
    setOpenedOn(null);
    setConsent(null);
  };
  return (
    <>
      <Button
        variant="outline"
        className="pc-assistbtn"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={t("assist.title")}
        onClick={(event) => {
          /* Safari does not focus a clicked button: the panel returns focus to whatever holds it. */
          event.currentTarget.focus();
          setOpenedOn(place);
        }}
      >
        <CircleHelp size={18} aria-hidden="true" />
        <span className="pc-assistbtn__label">{t("assist.title")}</span>
      </Button>
      <Drawer side="end" isOpen={isOpen} label={t("assist.title")} onClose={close}>
        <AssistPanel
          key={place}
          state={assist.state}
          scopes={assist.scopes}
          hasAsk={assist.hasAsk}
          hasHelp={assist.hasHelp}
          initialPane={lastPane}
          onPane={(pane) => {
            lastPane = pane;
          }}
          askConsent={(pane, then) => setConsent({ pane, then })}
          onClose={close}
        />
      </Drawer>
      {consent && isOpen ? (
        <AiConsentDialog
          purpose={consent.pane}
          onClose={() => setConsent(null)}
          onGranted={() => {
            setConsent(null);
            consent.then();
          }}
        />
      ) : null}
    </>
  );
}
