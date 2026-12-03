import { Bluetooth, Lock, Siren } from "lucide-react";
import CountUp from "../ui/CountUp";

export function BleVisual() {
  return (
    <div className="v-ble">
      <span className="v-ble__ping" /><span className="v-ble__ping v-ble__ping--2" />
      <span className="v-ble__core"><Bluetooth size={26} /></span>
      <span className="v-ble__read serif-num"><CountUp to={118} />/<CountUp to={76} /></span>
    </div>
  );
}

export function SummaryVisual() {
  return (
    <div className="v-sum">
      {[92, 74, 86, 58].map((w, i) => (
        <span key={i} className="v-sum__line" style={{ width: `${w}%`, animationDelay: `${i * 0.25}s` }} />
      ))}
    </div>
  );
}

export function CycleVisual() {
  return (
    <div className="v-cyc">
      {Array.from({ length: 28 }, (_, i) => (
        <i key={i} className={i > 11 && i < 17 ? "v-cyc__d v-cyc__d--p" : i === 3 ? "v-cyc__d v-cyc__d--t" : "v-cyc__d"} />
      ))}
    </div>
  );
}

export function CardVisual() {
  return (
    <div className="v-card">
      <div className="v-card__lock"><Lock size={14} /> 9:41</div>
      <div className="v-card__body"><Siren size={20} /><span className="v-card__bar" /><span className="v-card__bar v-card__bar--s" /></div>
    </div>
  );
}

export function BabyVisual() {
  return (
    <svg viewBox="0 0 200 90" className="v-baby" fill="none" strokeLinecap="round">
      <path d="M0 70C40 62 80 44 120 30S180 14 200 10" stroke="rgba(255,255,255,.18)" strokeWidth="2" />
      <path d="M0 78C40 70 80 54 120 40S180 24 200 20" stroke="rgba(255,255,255,.18)" strokeWidth="2" />
      <path className="v-baby__line" pathLength={1} d="M0 74C30 68 60 56 100 40S170 22 200 16" stroke="#f1a7d6" strokeWidth="3.5" />
    </svg>
  );
}

export function PregVisual() {
  return (
    <svg viewBox="0 0 100 100" className="v-preg" fill="none" strokeWidth="7" strokeLinecap="round">
      <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,.14)" />
      <circle className="v-preg__arc" cx="50" cy="50" r="40" stroke="#b7a8ff" pathLength={1} />
    </svg>
  );
}

export function LangVisual() {
  return (
    <div className="v-lang">
      {["Merhaba", "Hello", "Hallo", "Bonjour", "Hola", "Ciao"].map((w, i) => (
        <span key={w} style={{ animationDelay: `${i * 0.5}s` }}>{w}</span>
      ))}
    </div>
  );
}
