import { Check, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { clearFlash, useFlash } from "../../hooks/flash";
import { toastEnter } from "../../motion";

/** The confirmation line at the bottom end; the live region stays mounted so every message is announced. */
export function FlashToast() {
  const { t } = useTranslation("console");
  const message = useFlash();
  return (
    <div className="pc-toasts" role="status">
      <AnimatePresence>
        {message ? (
          <motion.div key={message.text} className="pc-toast" variants={toastEnter} initial="hidden" animate="shown" exit="gone">
            <Check size={18} aria-hidden="true" />
            <p>{message.text}</p>
            {message.action ? (
              <button
                type="button"
                className="pc-toast__action"
                onClick={() => {
                  const { onAction } = message.action ?? {};
                  clearFlash();
                  onAction?.();
                }}
              >
                {message.action.label}
              </button>
            ) : null}
            <button type="button" className="pc-toast__close" aria-label={t("common.close")} onClick={clearFlash}>
              <X size={16} aria-hidden="true" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
