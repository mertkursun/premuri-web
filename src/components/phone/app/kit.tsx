import { BatteryFull, CalendarDays, CheckSquare, Home, Pill, User, Wifi, Signal } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PERSON } from "./palette";
import "./app.css";

export type AppTab = "home" | "meds" | "visits" | "tasks" | "profile";

const TAB_ICONS = { home: Home, meds: Pill, visits: CalendarDays, tasks: CheckSquare, profile: User } as const;
const TAB_ORDER: readonly AppTab[] = ["home", "meds", "visits", "tasks", "profile"];


export function StatusBar() {
  return (
    <div className="app__status">
      <span className="num">9:41</span>
      <span className="app__status-icons">
        <Signal size={14} strokeWidth={2.4} />
        <Wifi size={14} strokeWidth={2.4} />
        <BatteryFull size={18} strokeWidth={2} />
      </span>
    </div>
  );
}

export function TabBar({ active }: { active: AppTab }) {
  const { t } = useTranslation("screens");
  return (
    <nav className="a-tabbar">
      {TAB_ORDER.map((tab) => {
        const Icon = TAB_ICONS[tab];
        const isOn = tab === active;
        return (
          <span key={tab} className={isOn ? "a-tab a-tab--on" : "a-tab"}>
            <Icon />
            {isOn ? t(`tabs.${tab}`) : null}
          </span>
        );
      })}
    </nav>
  );
}

interface AppShellProps {
  tab: AppTab;
  children: ReactNode;
  style?: CSSProperties;
  hasTabBar?: boolean;
}

export function AppShell({ tab, children, style, hasTabBar = true }: AppShellProps) {
  return (
    <div className="app" style={style}>
      <StatusBar />
      <div className="app__body">{children}</div>
      {hasTabBar ? <TabBar active={tab} /> : null}
    </div>
  );
}

export function Avatar({ name, slot }: { name: string; slot: number }) {
  return (
    <span className="a-avatar" style={{ background: PERSON[slot % PERSON.length] }}>
      {name.slice(0, 1)}
    </span>
  );
}

export function Chip({ tone, children }: { tone: "ok" | "warn" | "danger" | "soft"; children: ReactNode }) {
  return <span className={`a-chip a-chip--${tone}`}>{children}</span>;
}

/** Brand ring mark (three arcs + dot), used as the app header logo. */
export function Mark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" strokeWidth="6" strokeLinecap="round" aria-hidden="true">
      <path d="M29.13 9.9A15 15 0 0 1 35.49 33.64" stroke="#4F6BEB" />
      <path d="M26.6 38.77A15 15 0 0 1 9.9 29.13" stroke="#7A5CF0" />
      <path d="M9.9 18.87A15 15 0 0 1 18.87 9.9" stroke="#D2559B" />
      <circle cx="24" cy="24" r="5" fill="currentColor" />
    </svg>
  );
}
