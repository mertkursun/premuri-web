import { useQuery } from "@tanstack/react-query";
import { useOrg } from "../../auth/orgContext";
import { canManageStaff } from "../../lib/staffModel";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchAssessmentDetail, fetchAssessmentForm, fetchAssessmentForms, fetchResidentAssessments } from "../../services/facility/assessments";
import type { AssessmentDetail, FormDetail, FormList, ResidentAssessments } from "../../types/facilityG2bAssess";
import type { ConsoleRole } from "../../types/org";
import { useFacilityMode } from "./useFacilityMode";

/** Keys of the assessment reads. `formsOf` and `residentsOf` are the prefixes a write refreshes. */
const base = (orgId: string) => ["pc", "org", orgId, "facility"] as const;
export const assessmentKeys = {
  formsOf: (orgId: string) => [...base(orgId), "assessment-forms"] as const,
  forms: (orgId: string, isArchivedIncluded: boolean) => [...base(orgId), "assessment-forms", isArchivedIncluded] as const,
  form: (orgId: string, formId: string) => [...base(orgId), "assessment-form", formId] as const,
  residentsOf: (orgId: string) => [...base(orgId), "assessment-resident"] as const,
  resident: (orgId: string, orgPatientId: string) => [...base(orgId), "assessment-resident", orgPatientId] as const,
  detail: (orgId: string, assessmentId: string) => [...base(orgId), "assessment-detail", assessmentId] as const,
};

/** Asked once per mount and per change of what is asked; the user refreshes with the button (the resident reads are audited). */
const ONCE = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;

export const useAssessmentForms = (orgId: string, isArchivedIncluded: boolean, isAsked = true) =>
  useQuery<FormList, OrgError>({ queryKey: assessmentKeys.forms(orgId, isArchivedIncluded), queryFn: () => orThrow(fetchAssessmentForms(orgId, isArchivedIncluded)), enabled: isAsked, ...ONCE });

export const useAssessmentForm = (orgId: string, formId: string | null) =>
  useQuery<FormDetail, OrgError>({ queryKey: assessmentKeys.form(orgId, formId ?? ""), queryFn: () => orThrow(fetchAssessmentForm(formId ?? "")), enabled: formId !== null, ...ONCE });

export const useResidentAssessments = (orgId: string, orgPatientId: string) =>
  useQuery<ResidentAssessments, OrgError>({ queryKey: assessmentKeys.resident(orgId, orgPatientId), queryFn: () => orThrow(fetchResidentAssessments(orgPatientId)), ...ONCE });

export const useAssessmentDetail = (orgId: string, assessmentId: string) =>
  useQuery<AssessmentDetail, OrgError>({ queryKey: assessmentKeys.detail(orgId, assessmentId), queryFn: () => orThrow(fetchAssessmentDetail(assessmentId)), ...ONCE });

/**
 * Whether the rail shows "assessment forms": only for owner and manager of an organisation in facility mode whose
 * switch is on. A server without the function, a failed read and "off" all mean no item; nothing here shows an error.
 */
export function useAssessmentMenu(role: ConsoleRole): boolean {
  const { selectedOrgId } = useOrg();
  const { isOn } = useFacilityMode();
  const forms = useAssessmentForms(selectedOrgId ?? "", false, isOn && selectedOrgId !== null && canManageStaff(role));
  return forms.data?.isEnabled === true;
}
