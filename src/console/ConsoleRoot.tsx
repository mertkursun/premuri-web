import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LayoutGroup, MotionConfig } from "motion/react";
import { useMemo, useState } from "react";
import { AuthProvider } from "./auth/AuthProvider";
import { OrgProvider } from "./auth/OrgProvider";
import { ThemeContext } from "./hooks/themeContext";
import { useDisplayPreferences } from "./hooks/preferences";
import { useTheme } from "./hooks/useTheme";
import { registerConsoleNs } from "./i18n/ns";
import { BASE_TRANSITION } from "./motion";
import { useConsoleLocation } from "./routes/location";
import { DemoEntryPage } from "./routes/DemoEntryPage";
import { LoginArea } from "./routes/LoginArea";
import { OrgArea } from "./routes/OrgArea";
import { DEMO_ENTRY_PATH, isLoginPath } from "./routes/paths";
import "./styles/tokens.css";
import "./styles/console.css";
import "./styles/auth.css";
import "./styles/shell.css";
import "./styles/data.css";
import "./styles/screens.css";
import "./styles/schedule.css";
import "./styles/records.css";
import "./styles/gaps2.css";
import "./styles/settings.css";
import "./styles/teams.css";
import "./styles/load.css";
import "./styles/consoleAi.css";
import "./styles/assist.css";

registerConsoleNs();

const STALE_MS = 30_000;

/**
 * The console, loaded lazily by the site for every /console path (DESIGN-CONSOLE §0). Its own root (`.pc`, `data-theme`)
 * keeps every console style and variable away from the marketing pages.
 */
export default function ConsoleRoot() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: STALE_MS, retry: 1, refetchOnWindowFocus: false } } }),
  );
  const { theme, choice, choose, toggle } = useTheme();
  const themeState = useMemo(() => ({ theme, choice, choose, toggle }), [theme, choice, choose, toggle]);
  const { density } = useDisplayPreferences();
  const { path } = useConsoleLocation();
  return (
    <QueryClientProvider client={queryClient}>
      {/* Console addresses hold patient ids. The site's header rule is not reliable per path on Render, and index.html is shared. */}
      <meta name="referrer" content="no-referrer" />
      <meta name="robots" content="noindex, nofollow" />
      <ThemeContext value={themeState}>
        <MotionConfig reducedMotion="user" transition={BASE_TRANSITION}>
          <AuthProvider>
            <OrgProvider>
              <div className="pc" data-theme={theme} data-density={density}>
                <LayoutGroup id="pc">{path === DEMO_ENTRY_PATH ? <DemoEntryPage /> : isLoginPath(path) ? <LoginArea path={path} /> : <OrgArea />}</LayoutGroup>
              </div>
            </OrgProvider>
          </AuthProvider>
        </MotionConfig>
      </ThemeContext>
    </QueryClientProvider>
  );
}
