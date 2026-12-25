import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import type { FactGroup } from "../lib/reports/model";
import { styles } from "./theme";

/** Every text arrives translated: a PDF has no React context of the page. */
export interface PatientPdfProps { orgName: string; title: string; patient: string; meta: string; groups: readonly FactGroup[]; note: string; footer: string; locale: string; /** The logo as a `data:` address; without one the header is the name alone. */ logoUrl?: string | null }

export function PatientMonthlyPdf({ orgName, title, patient, meta, groups, note, footer, locale, logoUrl }: PatientPdfProps) {
  return (
    <Document title={`${title} · ${patient}`} author={orgName} language={locale}>
      <Page size="A4" style={styles.page}>
        <OrgHeader orgName={orgName} logoUrl={logoUrl} />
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

/** The organization's name, with its logo on the left when it has one. */
export function OrgHeader({ orgName, logoUrl }: { orgName: string; logoUrl?: string | null }) {
  if (!logoUrl) return <Text style={styles.org}>{orgName}</Text>;
  return (
    <View style={styles.brand}>
      <Image src={logoUrl} style={styles.brandLogo} />
      <Text style={styles.brandName}>{orgName}</Text>
    </View>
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
