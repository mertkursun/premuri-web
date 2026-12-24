import { Font, pdf } from "@react-pdf/renderer";
import regular from "./fonts/Inter-Regular.ttf?url";
import semiBold from "./fonts/Inter-SemiBold.ttf?url";
import { OrgSummaryPdf, type OrgPdfProps } from "./OrgSummaryPdf";
import { PatientMonthlyPdf, type PatientPdfProps } from "./PatientMonthlyPdf";
import { FONT } from "./theme";

/* The PDF default fonts have no ğ, ş, ı or İ, so Inter (OFL, fonts/OFL.txt) is embedded from this site. */
Font.register({ family: FONT, fonts: [{ src: regular, fontWeight: 400 }, { src: semiBold, fontWeight: 600 }] });
Font.registerHyphenationCallback((word) => [word]);

/** Loaded with a dynamic import on the first PDF: the library never reaches another screen. */
export const patientPdf = (props: PatientPdfProps): Promise<Blob> => pdf(<PatientMonthlyPdf {...props} />).toBlob();
export const orgPdf = (props: OrgPdfProps): Promise<Blob> => pdf(<OrgSummaryPdf {...props} />).toBlob();
