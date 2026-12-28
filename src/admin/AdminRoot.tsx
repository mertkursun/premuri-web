import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState, useSyncExternalStore } from "react";
import { I18nextProvider } from "react-i18next";
import { BASE_TRANSITION } from "../console/motion";
import { AdminApp } from "./AdminApp";
import { adminI18n } from "./i18n";

const DARK = "(prefers-color-scheme: dark)";

const subscribe = (notify: () => void) => {
  const media = window.matchMedia?.(DARK);
  media?.addEventListener("change", notify);
  return () => media?.removeEventListener("change", notify);
};

/** The panel's root: the console's `.pc` look, following the system theme. */
export function AdminRoot() {
  const isDark = useSyncExternalStore(subscribe, () => window.matchMedia?.(DARK).matches ?? false);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  return (
    <I18nextProvider i18n={adminI18n}>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user" transition={BASE_TRANSITION}>
          <div className="pc" data-theme={isDark ? "dark" : "light"} data-density="comfortable">
            <AdminApp />
          </div>
        </MotionConfig>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
