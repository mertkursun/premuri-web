import { StoreCodesPage } from "./routes/codes/StoreCodesPage";
import { CostsPage } from "./routes/costs/CostsPage";
import { FlagsPage } from "./routes/flags/FlagsPage";
import { GrowthPage } from "./routes/growth/GrowthPage";
import { PrivacyPage } from "./routes/privacy/PrivacyPage";
import { VersionsPage } from "./routes/versions/VersionsPage";
import { SystemPage } from "./routes/system/SystemPage";
import { useTranslation } from "react-i18next";
import { Shell } from "./components/Shell";
import { useLocationParts } from "./router";
import { AuditPage } from "./routes/audit/AuditPage";
import { BillingPage } from "./routes/billing/BillingPage";
import { CampaignListPage } from "./routes/campaigns/CampaignListPage";
import { CampaignPage } from "./routes/campaigns/CampaignPage";
import { LeadsPage } from "./routes/leads/LeadsPage";
import { OrgCreate } from "./routes/orgs/OrgCreate";
import { OrgDetail } from "./routes/orgs/OrgDetail";
import { OrgList } from "./routes/orgs/OrgList";
import { OverviewPage } from "./routes/overview/OverviewPage";
import { PendingPage } from "./routes/pending/PendingPage";
import { SubscriptionsPage } from "./routes/subscriptions/SubscriptionsPage";
import { UserDetail } from "./routes/users/UserDetail";
import { UserSearch } from "./routes/users/UserSearch";
import type { AdminCall } from "./services/call";

interface PagesProps {
  call: AdminCall;
  email: string;
  onSignOut: () => void;
}

function pageFor(path: string, query: URLSearchParams, call: AdminCall) {
  const orgId = /^\/kurumlar\/([0-9a-f-]{36})$/i.exec(path)?.[1];
  if (orgId) return { title: "org.title", section: "/kurumlar", view: <OrgDetail key={orgId} call={call} orgId={orgId} /> };
  if (path === "/kurumlar/yeni") return { title: "create.title", section: "/kurumlar", view: <OrgCreate call={call} leadId={query.get("lead")} /> };
  if (path === "/kurumlar") return { title: "orgs.title", section: "/kurumlar", view: <OrgList call={call} /> };
  if (path === "/basvurular") return { title: "leads.title", section: "/basvurular", view: <LeadsPage call={call} initialStatus={query.get("status")} /> };
  if (path === "/tahsilat") return { title: "billing.title", section: "/tahsilat", view: <BillingPage call={call} query={query} /> };
  const userId = /^\/kullanicilar\/([0-9a-f-]{36})$/i.exec(path)?.[1];
  if (userId) return { title: "user.title", section: "/kullanicilar", view: <UserDetail key={userId} call={call} userId={userId} /> };
  if (path === "/kullanicilar") return { title: "users.title", section: "/kullanicilar", view: <UserSearch call={call} /> };
  const campaignId = /^\/kampanyalar\/([0-9a-f-]{36}|yeni)$/i.exec(path)?.[1];
  if (campaignId) {
    const id = campaignId === "yeni" ? null : campaignId;
    return { title: "campaigns.title", section: "/kampanyalar", view: <CampaignPage key={campaignId} call={call} id={id} /> };
  }
  if (path === "/kampanyalar") return { title: "campaigns.title", section: "/kampanyalar", view: <CampaignListPage call={call} /> };
  if (path === "/abonelikler") return { title: "subs.title", section: "/abonelikler", view: <SubscriptionsPage call={call} /> };
  if (path === "/kodlar") return { title: "codes.title", section: "/kodlar", view: <StoreCodesPage call={call} /> };
  if (path === "/bekleyen") return { title: "pending.title", section: "/bekleyen", view: <PendingPage call={call} /> };
  if (path === "/sistem") return { title: "system.title", section: "/sistem", view: <SystemPage call={call} /> };
  if (path === "/maliyet") return { title: "costs.title", section: "/maliyet", view: <CostsPage call={call} /> };
  if (path === "/anahtarlar") return { title: "flags.title", section: "/anahtarlar", view: <FlagsPage call={call} /> };
  if (path === "/surumler") return { title: "versions.title", section: "/surumler", view: <VersionsPage call={call} /> };
  if (path === "/basvurular-kvkk") return { title: "privacy.title", section: "/basvurular-kvkk", view: <PrivacyPage call={call} /> };
  if (path === "/buyume") return { title: "growth.title", section: "/buyume", view: <GrowthPage call={call} /> };
  if (path === "/kayit") return { title: "audit.title", section: "/kayit", view: <AuditPage call={call} /> };
  return { title: "overview.title", section: "/", view: <OverviewPage call={call} /> };
}

export function Pages({ call, email, onSignOut }: PagesProps) {
  const { t } = useTranslation();
  const { path, query } = useLocationParts();
  const page = pageFor(path, query, call);
  return (
    <Shell title={t(page.title)} section={page.section} email={email} onSignOut={onSignOut}>
      {page.view}
    </Shell>
  );
}
