import { Document, Page, Text, View } from "@react-pdf/renderer";
import { PageFooter } from "./PatientMonthlyPdf";
import { styles } from "./theme";

export interface OrgPdfProps { orgName: string; title: string; meta: string; header: readonly string[]; lines: readonly (readonly string[])[]; note: string; footer: string; locale: string }

/** One landscape line per patient; the header row repeats on every page. */
export function OrgSummaryPdf({ orgName, title, meta, header, lines, note, footer, locale }: OrgPdfProps) {
  const cell = (text: string, index: number) => (
    <Text key={index} style={index === 0 ? styles.nameCell : styles.cell}>
      {text}
    </Text>
  );
  return (
    <Document title={`${title} · ${orgName}`} author={orgName} language={locale}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.org}>{orgName}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.meta}>{meta}</Text>
        <View style={styles.headRow} fixed>
          {header.map(cell)}
        </View>
        {lines.map((line, index) => (
          <View key={index} style={styles.row} wrap={false}>
            {line.map(cell)}
          </View>
        ))}
        <Text style={styles.note}>{note}</Text>
        <PageFooter text={footer} />
      </Page>
    </Document>
  );
}
