import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAssignCandidates, useStaff, useStaffLinks, useTeams } from "../../../hooks/orgQueries";
import { useOrgScope } from "../../../hooks/useOrgScope";
import { useStaffNames } from "../../../hooks/useStaffNames";
import { MAX_PAIRS, selectionProblem, type BulkMode, type SelectionProblem } from "../../../lib/bulkAssignModel";
import { matches } from "../../../lib/format";
import { areaOptions } from "../../../lib/scopeModel";
import { openTeams } from "../../../lib/teamModel";
import { Button } from "../../ui/Button";
import { FilterSelect } from "../../ui/FilterSelect";
import { Notice } from "../../ui/Notice";
import { PickList, type PickItem } from "../../ui/PickList";
import { SelectionBar } from "../../ui/SelectionBar";

const NONE: ReadonlySet<string> = new Set();

interface BulkSelectProps {
  mode: BulkMode;
  members: ReadonlySet<string>;
  groups: ReadonlySet<string>;
  /** The team the screen was opened for ("open in bulk assignment"). */
  initialTeamId: string | null;
  onMembers: (next: ReadonlySet<string>) => void;
  onGroups: (next: ReadonlySet<string>) => void;
  onPreview: () => void;
}

/** Step 1: staff on one side, patients on the other, the pair count and the way to the preview underneath. */
export function BulkSelect({ mode, members, groups, initialTeamId, onMembers, onGroups, onPreview }: BulkSelectProps) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const staff = useStaff(orgId);
  const links = useStaffLinks(orgId);
  const candidates = useAssignCandidates(orgId);
  const teams = openTeams(useTeams(orgId).data ?? []);
  const names = useStaffNames();
  const [staffQuery, setStaffQuery] = useState("");
  const [patientQuery, setPatientQuery] = useState("");
  const [staffTeam, setStaffTeam] = useState(initialTeamId);
  const [patientTeam, setPatientTeam] = useState(initialTeamId);
  const [area, setArea] = useState<string | null>(null);
  const [problem, setProblem] = useState<SelectionProblem | null>(null);
  const none = t("common.none");
  const teamOptions = teams.map((team) => ({ value: team.id, label: team.name }));
  const staffTeamIds = teams.find((team) => team.id === staffTeam)?.memberIds;

  const active = (staff.data ?? []).filter((member) => member.status === "active");
  const staffItems: PickItem[] = active
    .filter((member) => (!staffTeamIds || staffTeamIds.includes(member.memberId)) && (matches(staffQuery, names.label(member)) || matches(staffQuery, member.email)))
    .map((member) => ({
      id: member.memberId,
      title: names.label(member),
      meta: [t(`roles.${member.role}`), links.data ? t("bulk.staffMeta", { count: links.data.filter((link) => link.memberId === member.memberId).length }) : null].filter(Boolean).join(" · "),
    }));

  const all = candidates.data?.candidates ?? [];
  const areas = areaOptions(all.map((row) => ({ orgPatientId: row.orgPatientId, groupId: row.groupId, areaLabel: row.areaLabel })));
  const patientItems: PickItem[] = all
    .filter((row) => (!patientTeam || !teams.some((team) => team.id === patientTeam) || row.teamIds.includes(patientTeam)) && (!area || !areas.includes(area) || row.areaLabel === area) && matches(patientQuery, row.displayName, row.externalRef))
    .map((row) => ({
      id: row.groupId,
      title: row.displayName,
      meta: [row.areaLabel, t("bulk.seats", { current: row.caregiverCount === null ? none : format.number(row.caregiverCount), limit: row.caregiverLimit === null ? none : format.number(row.caregiverLimit) })].filter(Boolean).join(" · "),
      /* Removing a seat needs no consent; giving one does. */
      disabledReason: mode === "assign" && !row.hasConsent ? t("bulk.noConsent") : undefined,
    }));
  const openPatients = patientItems.filter((item) => !item.disabledReason).length;
  const hasStaffFilter = staffQuery.trim() !== "" || staffTeamIds !== undefined;
  const hasPatientFilter = patientQuery.trim() !== "" || patientTeam !== null || area !== null;
  const pairs = members.size * groups.size;

  const change = (apply: () => void) => {
    setProblem(null);
    apply();
  };
  const preview = () => {
    const found = selectionProblem(members.size, groups.size);
    setProblem(found);
    if (!found) onPreview();
  };
  const clearLink = (onClear: () => void) => <button type="button" className="pc-link" onClick={onClear}>{t("bulk.clearFilters")}</button>;

  return (
    <>
      {candidates.data?.isTruncated ? <Notice tone="info">{t("bulk.truncated", { count: all.length })}</Notice> : null}
      <div className="pc-bulk__columns">
        <PickList
          id="bulk-staff"
          label={t("bulk.staff.title")}
          items={staffItems}
          selected={members}
          onChange={(next) => change(() => onMembers(next))}
          search={{ label: t("bulk.staff.search"), value: staffQuery, onChange: setStaffQuery }}
          filters={teamOptions.length > 0 ? <FilterSelect id="bulk-staff-team" label={t("scope.team")} value={staffTeam} options={teamOptions} allLabel={t("scope.allTeams")} onChange={setStaffTeam} /> : undefined}
          countLabel={t("bulk.selected", { count: members.size })}
          selectAllLabel={t("bulk.staff.all", { count: staffItems.length })}
          emptyText={t(hasStaffFilter ? "bulk.staff.noMatch" : "bulk.staff.empty")}
          emptyAction={hasStaffFilter ? clearLink(() => { setStaffQuery(""); setStaffTeam(null); }) : undefined}
          isLoading={!staff.data}
          error={staff.data ? null : staff.error}
          onRetry={() => void staff.refetch()}
        />
        <PickList
          id="bulk-patients"
          label={t("bulk.patients.title")}
          items={patientItems}
          selected={groups}
          onChange={(next) => change(() => onGroups(next))}
          search={{ label: t("bulk.patients.search"), value: patientQuery, onChange: setPatientQuery }}
          filters={
            teamOptions.length > 0 || areas.length > 0 ? (
              <>
                {areas.length > 0 ? <FilterSelect id="bulk-patient-area" label={t("scope.area")} value={area} options={areas.map((value) => ({ value, label: value }))} allLabel={t("scope.allAreas")} onChange={setArea} /> : null}
                {teamOptions.length > 0 ? <FilterSelect id="bulk-patient-team" label={t("scope.team")} value={patientTeam} options={teamOptions} allLabel={t("scope.allTeams")} onChange={setPatientTeam} /> : null}
              </>
            ) : undefined
          }
          countLabel={t("bulk.selected", { count: groups.size })}
          selectAllLabel={t("bulk.patients.all", { count: patientItems.length, open: openPatients })}
          emptyText={t(hasPatientFilter ? "bulk.patients.noMatch" : "bulk.patients.empty")}
          emptyAction={hasPatientFilter ? clearLink(() => { setPatientQuery(""); setPatientTeam(null); setArea(null); }) : undefined}
          isLoading={!candidates.data}
          error={candidates.data ? null : candidates.error}
          onRetry={() => void candidates.refetch()}
        />
      </div>
      <SelectionBar
        summary={t("bulk.summary", { members: format.number(members.size), patients: format.number(groups.size), pairs: format.number(pairs), max: format.number(MAX_PAIRS) })}
        error={problem === "tooMany" ? t("bulk.problem.tooMany", { max: format.number(MAX_PAIRS), pairs: format.number(pairs) }) : problem === "empty" ? t("bulk.problem.empty") : null}
      >
        {mode === "assign" ? <p className="pc-caption">{t("bulk.role", { role: t("groupRole.caregiver") })}</p> : null}
        <Button variant="ghost" onClick={() => change(() => { onMembers(NONE); onGroups(NONE); })}>{t("bulk.clear")}</Button>
        <Button onClick={preview}>{t("bulk.preview.open")}</Button>
      </SelectionBar>
    </>
  );
}
