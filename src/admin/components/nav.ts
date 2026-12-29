import { Activity, Building2, Clock, Coins, CreditCard, FileCheck, Inbox, LayoutDashboard, Megaphone, ReceiptText, ScrollText, Smartphone, Ticket, ToggleLeft, TrendingUp, UserSearch, type LucideIcon } from "lucide-react";

interface NavItem { href: string; label: string; icon: LucideIcon }
interface NavGroup { heading: string; items: readonly NavItem[] }

export const NAV: readonly NavGroup[] = [
  {
    heading: "nav.work",
    items: [
      { href: "/", label: "nav.overview", icon: LayoutDashboard },
      { href: "/kurumlar", label: "nav.orgs", icon: Building2 },
      { href: "/basvurular", label: "nav.leads", icon: Inbox },
      { href: "/tahsilat", label: "nav.billing", icon: ReceiptText },
      { href: "/basvurular-kvkk", label: "nav.privacy", icon: FileCheck },
      { href: "/buyume", label: "nav.growth", icon: TrendingUp },
    ],
  },
  {
    heading: "nav.individual",
    items: [
      { href: "/kullanicilar", label: "nav.users", icon: UserSearch },
      { href: "/abonelikler", label: "nav.subs", icon: CreditCard },
      { href: "/kodlar", label: "nav.storeCodes", icon: Ticket },
      { href: "/bekleyen", label: "nav.pending", icon: Clock },
      { href: "/kampanyalar", label: "nav.campaigns", icon: Megaphone },
    ],
  },
  {
    heading: "nav.system",
    items: [
      { href: "/sistem", label: "nav.health", icon: Activity },
      { href: "/maliyet", label: "nav.costs", icon: Coins },
      { href: "/anahtarlar", label: "nav.flags", icon: ToggleLeft },
      { href: "/surumler", label: "nav.versions", icon: Smartphone },
    ],
  },
  { heading: "nav.security", items: [{ href: "/kayit", label: "nav.audit", icon: ScrollText }] },
];
