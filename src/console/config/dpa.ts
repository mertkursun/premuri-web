/**
 * Where the text of each data processing agreement version can be read. The version in force comes from the server
 * (`enterprise_settings.dpa_version`). A version without an entry here cannot be accepted: nobody may approve a text they
 * cannot open. The file is the publication copy of docs/ENTERPRISE-DPA-TR.md (apps/premuri): no internal notes; the
 * organisation is the one that accepts in the console. A new version = a new file and a new entry; never replace a file.
 */
export const DPA_DOCUMENTS: Readonly<Record<string, string>> = { "2027-01-v1": "/dpa/2027-01-v1.pdf" };
