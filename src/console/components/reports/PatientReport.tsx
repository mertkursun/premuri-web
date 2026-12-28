import { useIsFacilityRail } from "../../hooks/facility/useOrgMix";
import { Download, FileText, Printer } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useLogoForPdf } from "../../hooks/useOrgLogo";
import type { ReportWordsState } from "../../hooks/useReportWords";
import { downloadBlob, fileSlug } from "../../lib/download";
import { printReport } from "../../lib/print";
import { reportMonths } from "../../lib/reports/model";
import { fetchPatientMonth } from "../../services/reports";
import type { MonthReport, OrgPatient } from "../../types/org";
import { Button } from "../ui/Button";
import { SelectField } from "../ui/SelectField";
import { OrgErrorNotice } from "../ui/states";
import { PdfFailed } from "./PdfFailed";

interface PatientReportProps { patients: readonly OrgPatient[]; openGroups: ReadonlySet<string>; initialGroup: string; words: ReportWordsState; /** The card beside the form; the preview stands below both. */ children: ReactNode }
interface Made { report: MonthReport; month: string }

/** Patient + month → preview → PDF or print. The numbers are read once, on the button; that read is the audit row. */
export function PatientReport({ patients, openGroups, initialGroup, words, children }: PatientReportProps) {
  const { t } = useTranslation("console");
  const months = reportMonths(words.today);
  const [groupId, setGroupId] = useState(openGroups.has(initialGroup) ? initialGroup : "");
  const [month, setMonth] = useState(months[1] ?? "");
  const [hasError, setHasError] = useState(false);
  const [made, setMade] = useState<Made | null>(null);
  const action = useOrgAction();
  const isFacility = useIsFacilityRail();
  const pick = (next: () => void) => {
    next();
    setMade(null);
    setHasError(false);
    action.reset();
  };
  const create = async () => {
    if (action.isPending) return;
    setHasError(groupId === "");
    if (!groupId) return;
    setMade(null);
    const result = await action.run(() => fetchPatientMonth(groupId, month, "pdf"));
    if (result.ok) setMade({ report: result.data, month });
  };
  return (
    <>
      <section className="pc-card pc-block pc-col-6 pc-noprint" aria-labelledby="report-patient-title">
        <h2 className="pc-subtitle" id="report-patient-title">{t(isFacility ? "reports.resident.card" : "reports.patientCard")}</h2>
        <form
          className="pc-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <SelectField id="report-patient" label={t(isFacility ? "reports.resident.label" : "schedule.patient")} value={groupId} disabled={action.isPending} error={hasError ? t(isFacility ? "reports.resident.pickError" : "reports.pickPatientError") : null} options={[{ value: "", label: t(isFacility ? "reports.resident.pick" : "schedule.pickPatient") }, ...patients.map((patient) => ({ value: patient.groupId ?? "", label: openGroups.has(patient.groupId ?? "") ? patient.displayName : t("schedule.waiting", { name: patient.displayName }), isDisabled: !openGroups.has(patient.groupId ?? "") }))]} onChange={(value) => pick(() => setGroupId(value))} />
          <SelectField id="report-month" label={t("reports.month")} value={month} disabled={action.isPending} options={months.map((value) => ({ value, label: words.monthLabel(value) }))} onChange={(value) => pick(() => setMonth(value))} />
          <div className="pc-actions">
            <Button type="submit" isLoading={action.isPending} loadingLabel={t("reports.preparing")}>
              <FileText size={16} aria-hidden="true" />
              {t("reports.create")}
            </Button>
          </div>
        </form>
      </section>
      {children}
      <div className="pc-col-12" aria-live="polite">
        {action.error ? <OrgErrorNotice error={action.error} /> : null}
        {made ? <Preview made={made} words={words} /> : null}
      </div>
    </>
  );
}

function Preview({ made: { report, month }, words }: { made: Made; words: ReportWordsState }) {
  const { t } = useTranslation("console");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const logoForPdf = useLogoForPdf();
  const paper = useRef<HTMLElement>(null);
  const print = () => printReport(paper.current);
  const download = async () => {
    if (state === "busy") return;
    setState("busy");
    try {
      const { patientPdf } = await import("../../reports/renderPdf");
      downloadBlob(`${fileSlug(t("reports.title"))}-${fileSlug(report.patientName)}-${month.slice(0, 7)}.pdf`, await patientPdf({ ...words.patientPdf(report, month), logoUrl: await logoForPdf() }));
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <section ref={paper} className="pc-card pc-report" aria-labelledby="report-title">
      <header className="pc-report__head">
        <p className="pc-report__org">{words.orgName}</p>
        <h2 className="pc-title" id="report-title">{t("reports.previewTitle", { patient: report.patientName })}</h2>
        <p className="pc-caption">{[words.monthLabel(month), report.externalRef ? t("reports.refNo", { ref: report.externalRef }) : null].filter(Boolean).join(" · ")}</p>
      </header>
      <div className="pc-report__groups">
        {words.groups(report, month).map((group) => (
          <section key={group.id} aria-label={group.title}>
            <h3 className="pc-subtitle">{group.title}</h3>
            <dl className="pc-report__facts">
              {group.facts.map((fact) => (
                <div key={fact.id}>
                  <dt>{fact.label}</dt>
                  <dd className="pc-num">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="pc-caption">{t("reports.note")}</p>
      {state === "failed" ? <PdfFailed onPrint={print} /> : null}
      <div className="pc-pagebar pc-noprint">
        <p className="pc-caption">{t("reports.stored")}</p>
        <div className="pc-actions">
          <Button variant="outline" onClick={print}>
            <Printer size={16} aria-hidden="true" />
            {t("reports.print")}
          </Button>
          <Button isLoading={state === "busy"} loadingLabel={t("reports.preparing")} onClick={() => void download()}>
            <Download size={16} aria-hidden="true" />
            {t("reports.download")}
          </Button>
        </div>
      </div>
    </section>
  );
}
