import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LayoutGroup, MotionConfig } from "motion/react";
import { useMemo, useState } from "react";
import { AuthProvider } from "./auth/AuthProvider";
import { OrgProvider } from "./auth/OrgProvider";
import { ThemeContext } from "./hooks/themeContext";
import { useTheme } from "./hooks/useTheme";
import { registerConsoleNs } from "./i18n/ns";
import { BASE_TRANSITION } from "./motion";
import { useConsoleLocation } from "./routes/location";
import { LoginArea } from "./routes/LoginArea";
import { OrgArea } from "./routes/OrgArea";
import { isLoginPath } from "./routes/paths";
import "./styles/tokens.css";
import "./styles/console.css";
import "./styles/auth.css";
import "./styles/shell.css";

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
  const { theme, toggle } = useTheme();
  const themeState = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  const { path } = useConsoleLocation();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext value={themeState}>
        <MotionConfig reducedMotion="user" transition={BASE_TRANSITION}>
          <AuthProvider>
            <OrgProvider>
              <div className="pc" data-theme={theme}>
                <LayoutGroup id="pc">{isLoginPath(path) ? <LoginArea path={path} /> : <OrgArea />}</LayoutGroup>
              </div>
            </OrgProvider>
          </AuthProvider>
        </MotionConfig>
      </ThemeContext>
    </QueryClientProvider>
  );
}
