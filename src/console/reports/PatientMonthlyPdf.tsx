import { Document, Page, Text, View } from "@react-pdf/renderer";
import type { FactGroup } from "../lib/reports/model";
import { styles } from "./theme";

/** Every text arrives translated: a PDF has no React context of the page. */
export interface PatientPdfProps { orgName: string; title: string; patient: string; meta: string; groups: readonly FactGroup[]; note: string; footer: string; locale: string }

export function PatientMonthlyPdf({ orgName, title, patient, meta, groups, note, footer, locale }: PatientPdfProps) {
  return (
    <Document title={`${title} · ${patient}`} author={orgName} language={locale}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.org}>{orgName}</Text>
        <Text style={styles.title}>{`${title} · ${patient}`}</Text>
        <Text style={styles.meta}>{meta}</Text>
        {groups.map((group) => (
          <View key={group.id} style={styles.group} wrap={false}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            {group.facts.map((fact) => (
              <View key={fact.id} style={styles.fact}>
                <Text>{fact.label}</Text>
                <Text style={styles.value}>{fact.value}</Text>
              </View>
            ))}
          </View>
        ))}
        <Text style={styles.note}>{note}</Text>
        <PageFooter text={footer} />
      </Page>
    </Document>
  );
}

export function PageFooter({ text }: { text: string }) {
  return (
    <View style={styles.footer} fixed>
      <Text>{text}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}
