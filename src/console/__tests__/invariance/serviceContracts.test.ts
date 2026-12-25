import { beforeEach, describe, expect, it, vi } from "vitest";
import * as alerts from "../../services/alerts";
import * as audit from "../../services/audit";
import * as auditChain from "../../services/auditChain";
import * as auth from "../../services/auth";
import * as contacts from "../../services/contacts";
import * as exportAudit from "../../services/exportAudit";
import * as familySeats from "../../services/familySeats";
import * as groupDetail from "../../services/groupDetail";
import * as invites from "../../services/invites";
import * as notifications from "../../services/notifications";
import * as orgLogo from "../../services/orgLogo";
import * as orgSession from "../../services/orgSession";
import * as orgSettings from "../../services/orgSettings";
import * as bulkAssign from "../../services/bulkAssign";
import * as overview from "../../services/overview";
import * as patients from "../../services/patients";
import * as reports from "../../services/reports";
import * as shifts from "../../services/shifts";
import * as staff from "../../services/staff";
import * as staffLoad from "../../services/staffLoad";
import * as staffStep from "../../services/staffStep";
import * as teams from "../../services/teams";
import * as usage from "../../services/usage";
import * as visits from "../../services/visits";
import * as workPhones from "../../services/workPhones";
import { createRecorder } from "./recordingSupabase";

/**
 * CH143: the RPC names, argument shapes and table queries the console sends today. A difference
 * means an existing contract with the server changed. Regenerate only on an explicit decision
 * (`npx vitest run invariance -u`).
 */
const current = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("../../services/supabase", () => ({ getSupabase: () => current.client }));

const FROM = "2026-11-01T00:00:00.000Z";
const TO = "2026-12-01T00:00:00.000Z";
const NOW = "2026-11-10T09:00:00.000Z";
const shift = { groupId: "group-1", caregiverUserId: "user-1", startsAt: FROM, endsAt: TO, note: null };
const filter = { actorUserId: "user-1", orgPatientId: "patient-1", action: null, fromIso: FROM, toIso: TO };
const emptyFilter = { actorUserId: null, orgPatientId: null, action: null, fromIso: null, toIso: null };

type Calls = Record<string, () => unknown>;

const SERVICES: Record<string, Calls> = {
  alerts: {
    fetchLiveAlerts: () => alerts.fetchLiveAlerts("org-1"),
    fetchResolvedAlerts: () => alerts.fetchResolvedAlerts("org-1", FROM),
    acknowledgeAlert: () => alerts.acknowledgeAlert("alert-1"),
    resolveAlert: () => alerts.resolveAlert("alert-1"),
    subscribeToAlerts: () =>
      alerts.subscribeToAlerts("org-1", { onChange: () => undefined, onState: () => undefined }),
  },
  audit: {
    fetchAuditPage: () => audit.fetchAuditPage("org-1", filter, 100),
    fetchAuditPageUnfiltered: () => audit.fetchAuditPage("org-1", emptyFilter, null),
    fetchAuditAll: () => audit.fetchAuditAll("org-1", filter),
    fetchSettingsChanges: () => audit.fetchSettingsChanges("org-1"),
    verifyChain: () => auditChain.verifyChain("org-1"),
    logExport: () => exportAudit.logExport("org-1", "audit", 3),
  },
  auth: {
    signInWithPassword: () => auth.signInWithPassword("a@example.com", "secret"),
    signOut: () => auth.signOut(),
    signOutOthers: () => auth.signOut("others"),
    fetchFactors: () => auth.fetchFactors(),
    enrollTotp: () => auth.enrollTotp(),
    verifyTotp: () => auth.verifyTotp("factor-1", "123456"),
    verifyRecoveryCode: () => auth.verifyRecoveryCode("code-1"),
    generateRecoveryCodes: () => auth.generateRecoveryCodes(),
    renewRecoveryCodes: () => auth.renewRecoveryCodes(true),
    fetchRecoveryRemaining: () => auth.fetchRecoveryRemaining(),
    requestPasswordReset: () => auth.requestPasswordReset("a@example.com", "https://x.test/r"),
    updatePassword: () => auth.updatePassword("secret"),
  },
  session: {
    fetchMyMemberships: () => orgSession.fetchMyMemberships("user-1"),
    fetchOrgRole: () => orgSession.fetchOrgRole("org-1"),
    acknowledgeConfidentiality: () => orgSession.acknowledgeConfidentiality("org-1"),
    inviteStaff: () => invites.inviteStaff("org-1", "caregiver", ["a@example.com"]),
    acceptStaffInvite: () => invites.acceptStaffInvite("ABCD1234"),
  },
  settings: {
    fetchSettings: () => orgSettings.fetchSettings("org-1"),
    fetchPolicy: () => orgSettings.fetchPolicy(),
    updateSettings: () =>
      orgSettings.updateSettings("org-1", { name: "Name", timezone: "Europe/Istanbul" }),
    removeLogo: () => orgLogo.removeLogo("org-1"),
  },
  patients: {
    fetchGroupOverview: () => overview.fetchGroupOverview("org-1"),
    fetchGroupDetail: () => groupDetail.fetchGroupDetail("group-1"),
    fetchPatients: () => patients.fetchPatients("org-1"),
    fetchPatientByGroup: () => patients.fetchPatientByGroup("org-1", "group-1"),
    fetchConsents: () => patients.fetchConsents("org-1"),
    fetchGroupConsents: () => patients.fetchGroupConsents("org-1", "group-1"),
    fetchStaffLinks: () => patients.fetchStaffLinks("org-1"),
    createPatientGroup: () =>
      patients.createPatientGroup("org-1", {
        displayName: "Name",
        externalRef: null,
        addressLine: "Street",
        geo: { lat: 1, lng: 2 },
      }),
    updatePatient: () =>
      patients.updatePatient("org-1", "patient-1", { display_name: "Name", external_ref: "r1" }),
    createFamilyInvite: () => patients.createFamilyInvite("group-1", "viewer"),
    fetchConsentCandidates: () => patients.fetchConsentCandidates("group-1"),
    requestConsent: () => patients.requestConsent("group-1", "user-1"),
    attestConsent: () =>
      patients.attestConsent("group-1", {
        subject: "patient",
        documentRef: "doc-1",
        signedOn: "2026-11-01",
      }),
    revokeConsent: () => patients.revokeConsent("group-1"),
    countGroupFutureShifts: () => patients.countGroupFutureShifts("group-1", NOW),
  },
  schedule: {
    fetchShiftsBetween: () => shifts.fetchShiftsBetween("org-1", FROM, TO),
    createShift: () => shifts.createShift("org-1", shift),
    updateShift: () => shifts.updateShift("org-1", "shift-1", shift),
    cancelShift: () => shifts.cancelShift("org-1", "shift-1"),
    fetchVisits: () => visits.fetchVisits("org-1", FROM, TO),
    fetchVisit: () => visits.fetchVisit("org-1", "visit-1"),
    fetchCorrections: () => visits.fetchCorrections("visit-1"),
    correctVisit: () => visits.correctVisit("visit-1", { status: "voided" }, "reason"),
  },
  staff: {
    fetchStaff: () => staff.fetchStaff("org-1", true),
    fetchStaffWithoutDirectory: () => staff.fetchStaff("org-1", false),
    fetchSeatUsage: () => staff.fetchSeatUsage("org-1"),
    fetchPendingInvites: () => staff.fetchPendingInvites("org-1"),
    fetchScheduledShifts: () => staff.fetchScheduledShifts("org-1", FROM, TO),
    fetchLastVisits: () => staff.fetchLastVisits("org-1", "user-1"),
    cancelInvite: () => staff.cancelInvite("invite-1"),
    fetchOffboardImpact: () =>
      staff.fetchOffboardImpact(
        "org-1",
        { memberId: "member-1", userId: "user-1", email: "a@example.com" },
        NOW,
      ),
    assignStaff: () => staff.assignStaff("group-1", "member-1", "caregiver"),
    unassignStaff: () => staff.unassignStaff("group-1", "member-1"),
    setMemberRole: () => staff.setMemberRole("member-1", "coordinator"),
    offboardMember: () => staff.offboardMember("member-1"),
    fetchFamilySeats: () => familySeats.fetchFamilySeats("org-1"),
    removeFamilySeat: () => familySeats.removeFamilySeat("seat-1"),
    fetchStepStatus: () => staffStep.fetchStepStatus("org-1"),
    confirmStaffStep: () => staffStep.confirmStaffStep("member-1"),
    fetchRecentJoins: () => staffStep.fetchRecentJoins("member-1"),
    removeGroupPerson: () => staffStep.removeGroupPerson("seat-1"),
    resetConsoleStep: () => staffStep.resetConsoleStep("member-1"),
  },
  billing: {
    fetchUsage: () => usage.fetchUsage("org-1"),
    fetchUsageEstimate: () => usage.fetchUsageEstimate("org-1"),
    fetchContract: () => usage.fetchContract("org-1", "2026-11-10"),
    fetchPatientMonth: () => reports.fetchPatientMonth("group-1", "2026-11-01", "csv"),
    fetchOrgMonth: () => reports.fetchOrgMonth("org-1", "2026-11-01", "pdf"),
  },
  /* Added with the screens of the gap plan (G15, G22, G23); nothing above changed. */
  staffLoad: {
    fetchStaffLoad: () => staffLoad.fetchStaffLoad("org-1", "2026-11-04", "2026-11-10"),
    saveLoadSettings: () => staffLoad.saveLoadSettings("org-1", { weeklyHoursHigh: 45, weeklyHoursOver: 60, patientsHigh: 8, patientsOver: 12, nightRatioHigh: 0.4, minRestHours: 11 }),
    setAbsence: () => staffLoad.setAbsence("member-1", "2026-11-10", "2026-11-12"),
    clearAbsence: () => staffLoad.clearAbsence("absence-1"),
  },
  notifications: {
    fetchNotifyRules: () => notifications.fetchNotifyRules("org-1"),
    saveNotifyRules: () =>
      notifications.saveNotifyRules("org-1", [
        { kind: "sos", step: 1, channel: "email", targets: ["coordinators", "managers"], mode: "delay", afterMinutes: 0, dailyAt: null, ignoresQuietHours: true },
        { kind: "stock_low", step: 1, channel: "email", targets: ["coordinators"], mode: "daily", afterMinutes: 0, dailyAt: "09:00", ignoresQuietHours: false },
      ]),
    fetchMyNotifyPrefs: () => notifications.fetchMyNotifyPrefs("org-1"),
    saveMyNotifyPrefs: () => notifications.saveMyNotifyPrefs("org-1", ["sos", "visit_missed"], "23:00", "07:00"),
    saveMyNotifyPrefsWithoutQuiet: () => notifications.saveMyNotifyPrefs("org-1", ["sos"], null, null),
    fetchMyDeliveries: () => notifications.fetchMyDeliveries("org-1"),
    markDeliveriesSeen: () => notifications.markDeliveriesSeen("org-1"),
  },
  /* Added with G11 (area, work phone, audited file of skipped pairs) and G29 (emergency line, contacts); nothing above changed. */
  contacts: {
    fetchEmergencyLines: () => contacts.fetchEmergencyLines("org-1"),
    saveEmergencyLine: () => contacts.saveEmergencyLine("org-1", { lineId: null, label: "Line", phone: "+902165550123", teamId: "team-1", isActive: true }),
    closeEmergencyLine: () => contacts.saveEmergencyLine("org-1", { lineId: "line-1", label: "Line", phone: "+902165550123", teamId: null, isActive: false }),
    fetchGroupContacts: () => contacts.fetchGroupContacts("group-1"),
    setPatientArea: () => teams.setPatientArea("patient-1", "Floor 2"),
    fetchWorkPhones: () => workPhones.fetchWorkPhones("org-1"),
    setWorkPhone: () => workPhones.setWorkPhone("member-1", "+905325550101"),
    clearWorkPhone: () => workPhones.setWorkPhone("member-1", null),
    logSkippedExport: () => exportAudit.logExport("org-1", "bulk_skipped", 2),
  },
  /* Added with the server limits of 20270120000010 / …11 (team apply in parts, paged overview, staff load file); nothing above changed. */
  paging: {
    previewTeam: () => bulkAssign.previewTeam("team-1"),
    applyTeamPart: () => bulkAssign.applyTeamPart("team-1", 50),
    fetchOverviewPage: () => overview.fetchOverviewPage("org-1", { teamId: "team-1", area: "Floor 2", status: "active", search: "ay" }, { p: 40, t: null, n: "Ayten", id: "patient-1" }),
    fetchOverviewFirstPage: () => overview.fetchOverviewPage("org-1", { teamId: null, area: null, status: null, search: "" }, null),
    logStaffLoadExport: () => exportAudit.logExport("org-1", "staff_load", 4),
  },
};

describe("console service contracts", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(NOW));
  });

  it.each(Object.entries(SERVICES))("%s sends the same requests", async (name, calls) => {
    const out: Record<string, unknown> = {};
    for (const [call, run] of Object.entries(calls)) {
      const { client, sent } = createRecorder();
      current.client = client;
      await run();
      out[call] = sent;
    }
    const text = `${JSON.stringify(out, (_key, v: unknown) => (v === undefined ? "<undefined>" : typeof v === "function" ? "<function>" : v), 2)}\n`;
    await expect(text).toMatchFileSnapshot(`./golden/${name}.json`);
  });
});
