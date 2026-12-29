import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LayoutGroup, MotionConfig } from "motion/react";
import { useMemo, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { ThemeContext } from "../console/hooks/themeContext";
import { useTheme } from "../console/hooks/useTheme";
import { BASE_TRANSITION } from "../console/motion";
import { AdminApp } from "./AdminApp";
import { adminI18n } from "./i18n";

/** The panel's root: the console's `.pc` look and theme (the system's until the person picks one). */
export function AdminRoot() {
  const { theme, choice, choose, toggle } = useTheme();
  const themeState = useMemo(() => ({ theme, choice, choose, toggle }), [theme, choice, choose, toggle]);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  return (
    <I18nextProvider i18n={adminI18n}>
      <QueryClientProvider client={queryClient}>
        <ThemeContext value={themeState}>
          <MotionConfig reducedMotion="user" transition={BASE_TRANSITION}>
            <div className="pc" data-theme={theme} data-density="comfortable">
              <LayoutGroup id="pc"><AdminApp /></LayoutGroup>
            </div>
          </MotionConfig>
        </ThemeContext>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
