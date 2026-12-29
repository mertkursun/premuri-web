import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../console/components/ui/Button";
import { Section } from "../../components/Facts";
import { QueryBody } from "../../components/QueryBody";
import { Empty } from "../../components/states";
import { Table, type Column } from "../../components/Table";
import { dateTime } from "../../format";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { PLATFORMS, type VersionSetting, type Versions } from "./model";
import { VersionDialog } from "./VersionDialog";

const UNSET = { minVersion: null, isReporting: false, updatedAt: null };

/** AP39: which versions are in use, and the lowest one the app asks to be updated from. */
export function VersionsPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  const query = useAdminQuery<Versions>(call, "versions.get");
  const [editing, setEditing] = useState<VersionSetting | null>(null);
  const settingColumns: Column<VersionSetting>[] = [
    { id: "platform", label: t("versions.platform"), cell: (row) => t(`versions.os.${row.platform}`) },
    { id: "min", label: t("versions.min"), cell: (row) => row.minVersion ?? t("versions.noMin") },
    { id: "report", label: t("versions.reporting"), cell: (row) => t(row.isReporting ? "flags.on" : "flags.off") },
    {
      id: "edit",
      label: t("flags.change"),
      cell: (row) => (
        <Button variant="ghost" aria-label={t("versions.editOf", { os: t(`versions.os.${row.platform}`) })} onClick={() => setEditing(row)}>
          {t("versions.edit")}
        </Button>
      ),
    },
  ];
  const reportedColumns: Column<Versions["reported"][number]>[] = [
    { id: "platform", label: t("versions.platform"), cell: (row) => t(`versions.os.${row.platform}`) },
    { id: "version", label: t("versions.version"), cell: (row) => row.version },
    { id: "accounts", label: t("versions.accounts"), isNumber: true, cell: (row) => row.accounts },
    { id: "seen", label: t("versions.lastSeen"), isNumber: true, cell: (row) => dateTime(row.lastSeenAt) },
  ];
  return (
    <div className="pc-stack">
      <QueryBody query={query}>
        {(data) => (
          <>
            <Section title={t("versions.settings")}>
              <p>{t("versions.lead")}</p>
              <Table
                caption={t("versions.settings")}
                columns={settingColumns}
                rows={PLATFORMS.map((platform) => data.platforms.find((row) => row.platform === platform) ?? { platform, ...UNSET })}
                rowKey={(row) => row.platform}
              />
            </Section>
            <Section title={t("versions.reported")}>
              {data.reported.length === 0 ? (
                <Empty title={t("versions.empty")} />
              ) : (
                <Table caption={t("versions.reported")} columns={reportedColumns} rows={data.reported} rowKey={(row) => `${row.platform}-${row.version}`} />
              )}
            </Section>
          </>
        )}
      </QueryBody>
      {editing ? <VersionDialog call={call} setting={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
