import {
  ArrowLeftRight, BatteryFull, Bell, CalendarDays, ChevronLeft, CircleHelp, HeartPulse, House, Menu, Pill, Plus, Signal, Wifi,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PERSON } from "./palette";
import "./app.css";

export type AppTab = "home" | "meds" | "calendar" | "vitals" | "more";

const TAB_ICONS: Record<AppTab, LucideIcon> = { home: House, meds: Pill, calendar: CalendarDays, vitals: HeartPulse, more: Menu };
const TAB_ORDER: readonly AppTab[] = ["home", "meds", "calendar", "vitals", "more"];

export function StatusBar() {
  return (
    <div className="app__status">
      <span className="app__num" style={{ fontSize: "calc(var(--u) * 15)" }}>9:41</span>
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

/** Which space the screen belongs to: the personal account is blue, a care group violet (the app's `buildTheme(scheme, "personal")`). */
export type Space = "personal" | "care";

interface AppShellProps {
  /** Active tab; omit for a stack screen (no tab bar). */
  tab?: AppTab;
  space?: Space | "dark";
  children: ReactNode;
  style?: CSSProperties;
}

export function AppShell({ tab, space = "personal", children, style }: AppShellProps) {
  return (
    <div className={space === "personal" ? "app" : `app app--${space}`} style={style}>
      <StatusBar />
      <div className="app__body">{children}</div>
      {tab ? <TabBar active={tab} /> : null}
    </div>
  );
}

export function HelpButton() {
  return <span className="a-circle a-circle--help"><CircleHelp /></span>;
}

export function RoundButton({ icon: Icon, primary = false }: { icon: LucideIcon; primary?: boolean }) {
  return <span className={primary ? "a-circle a-circle--primary" : "a-circle"}><Icon /></span>;
}

/** Tab screen header: left-aligned title, help mark and one round action ("+" or switch account). */
export function TabHeader({ title, action = "add" }: { title: string; action?: "add" | "switch" }) {
  return (
    <div className="a-head">
      <h1 className="a-head__title">{title}</h1>
      <HelpButton />
      <RoundButton icon={action === "add" ? Plus : ArrowLeftRight} primary={action === "add"} />
    </div>
  );
}

/** Stack screen header: round back button, centred title, optional trailing round button. */
export function StackHeader({ title, trailing }: { title?: string; trailing?: LucideIcon | readonly LucideIcon[] }) {
  const buttons = trailing === undefined ? [] : Array.isArray(trailing) ? trailing : [trailing];
  return (
    <div className="a-head a-head--stack">
      <RoundButton icon={ChevronLeft} />
      <h1 className="a-head__title">{title}</h1>
      {buttons.length > 0 ? buttons.map((icon, i) => <RoundButton key={i} icon={icon} />) : <span style={{ width: "calc(var(--u) * 46)" }} />}
    </div>
  );
}

export function BellButton({ count }: { count?: number }) {
  return (
    <span className="a-circle">
      <Bell />
      {count ? <span className="a-badge">{count}</span> : null}
    </span>
  );
}

export function Avatar({ name, slot, large = false }: { name: string; slot: number; large?: boolean }) {
  return (
    <span className={large ? "a-avatar a-avatar--lg" : "a-avatar"} style={{ background: PERSON[slot % PERSON.length] }}>
      {name.slice(0, 1)}
    </span>
  );
}

/** Brand ring mark (three arcs + dot), used as the site logo. */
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
