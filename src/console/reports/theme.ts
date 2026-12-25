import { StyleSheet } from "@react-pdf/renderer";

/** Print palette: the light console tokens (docs/console-tokens.json). A PDF cannot read CSS variables. */
const COLOR = { text: "#14172B", muted: "#565B78", line: "#DEDAEE", primary: "#5A44D4", head: "#F2F0FA" } as const;
export const FONT = "Inter";

export const styles = StyleSheet.create({
  /* No lineHeight here: react-pdf then drops the fixed footer with its page number. */
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 40, fontFamily: FONT, fontSize: 10, color: COLOR.text },
  org: { color: COLOR.primary, fontWeight: 600, marginBottom: 6 },
  /* Logo on the left, at most 32 pt high, the name beside it (DESIGN-CONSOLE §14.13 G57). */
  brand: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  brandLogo: { height: 32, maxWidth: 160, objectFit: "contain", objectPositionX: 0, marginRight: 8 },
  brandName: { color: COLOR.primary, fontWeight: 600 },
  title: { fontSize: 20, fontWeight: 600, lineHeight: 1.25 },
  meta: { color: COLOR.muted, marginTop: 4, marginBottom: 20 },
  group: { marginBottom: 16 },
  groupTitle: { fontSize: 12, fontWeight: 600, marginBottom: 4 },
  fact: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, borderTopWidth: 1, borderTopColor: COLOR.line },
  value: { fontWeight: 600 },
  note: { color: COLOR.muted, marginTop: 4 },
  footer: { position: "absolute", bottom: 28, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", color: COLOR.muted, fontSize: 8 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: COLOR.line, paddingVertical: 4, fontSize: 8 },
  headRow: { flexDirection: "row", backgroundColor: COLOR.head, paddingVertical: 5, fontSize: 7.5, fontWeight: 600 },
  nameCell: { flex: 3, paddingHorizontal: 4 },
  cell: { flex: 1, paddingHorizontal: 3, textAlign: "right" },
});
