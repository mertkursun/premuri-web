import type { TFunction } from "i18next";
import type { MetricScopes, ScopeFilter } from "../../services/consoleAssist";

export const scopeOptions = (t: TFunction<"consoleAi", undefined>, scopes: MetricScopes): { value: string; label: string }[] => [
  ...scopes.units.map((unit) => ({ value: `unit:${unit.id}`, label: `${unit.facilityName} · ${unit.name}` })),
  ...scopes.teams.map((team) => ({ value: `team:${team.id}`, label: t("assist.scope.team", { name: team.name }) })),
  ...scopes.areas.map((area) => ({ value: `area:${area}`, label: t("assist.scope.area", { name: area }) })),
];

export function parseScope(key: string | null): ScopeFilter {
  const [type, ...rest] = key?.split(":") ?? [];
  const value = rest.join(":");
  if (type === "unit") return { unit_id: value };
  if (type === "team") return { team_id: value };
  return type === "area" ? { area: value } : {};
}
