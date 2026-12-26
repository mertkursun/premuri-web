/** Query keys of facility mode; under the organisation's root (`keys.org`), so leaving an organisation purges them with the rest. */
export const facilityKeys = {
  mode: (orgId: string) => ["pc", "org", orgId, "facility-mode"] as const,
  all: (orgId: string) => ["pc", "org", orgId, "facility"] as const,
  facilities: (orgId: string) => ["pc", "org", orgId, "facility", "facilities"] as const,
  structure: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "structure", facilityId] as const,
  overview: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "overview", facilityId] as const,
  residents: (orgId: string, facilityId: string) => ["pc", "org", orgId, "facility", "residents", facilityId] as const,
  contacts: (orgId: string, orgPatientId: string) => ["pc", "org", orgId, "facility", "contacts", orgPatientId] as const,
  unitStaff: (orgId: string) => ["pc", "org", orgId, "facility", "unit-staff"] as const,
  titles: (orgId: string) => ["pc", "org", orgId, "facility", "titles"] as const,
  capabilities: (orgId: string) => ["pc", "org", orgId, "facility", "capabilities"] as const,
  coordinatorUnits: (orgId: string) => ["pc", "org", orgId, "facility", "coordinator-units"] as const,
  templates: (orgId: string) => ["pc", "org", orgId, "facility", "templates"] as const,
  shiftsOf: (orgId: string) => ["pc", "org", orgId, "facility", "shifts"] as const,
  shifts: (orgId: string, unitId: string, monday: string) => ["pc", "org", orgId, "facility", "shifts", unitId, monday] as const,
  duty: (orgId: string, from: string, to: string) => ["pc", "org", orgId, "facility", "duty", from, to] as const,
  openDuty: (orgId: string) => ["pc", "org", orgId, "facility", "duty-open"] as const,
};
