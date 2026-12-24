/**
 * Where the text of each data processing agreement version can be read. The version in force comes from the server
 * (`enterprise_settings.dpa_version`). A version without an entry here cannot be accepted: nobody may approve a text they
 * cannot open. TODO(user): publish the lawyer-reviewed text and add its address, e.g. { "2027-01-v1": "/dpa/2027-01-v1.pdf" }.
 */
export const DPA_DOCUMENTS: Readonly<Record<string, string>> = {};
