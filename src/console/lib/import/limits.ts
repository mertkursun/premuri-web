/** What the browser reads at most (CONSOLE-IMPORT-PLAN §10). */
const MB = 1024 * 1024;
export const MAX_FILE_BYTES = 5 * MB;
export const MAX_UNPACKED_BYTES = 50 * MB;
export const MAX_ZIP_ENTRIES = 200;
export const MAX_ZIP_RATIO = 100;
/** Below this a high ratio is only a small, repetitive file. */
export const RATIO_FLOOR_BYTES = MB;
export const MAX_SHEETS = 20;
export const MAX_COLUMNS = 60;
export const MAX_CELL_CHARS = 500;
/** The header may stand below a title, a logo row or a date. */
export const MAX_HEADER_ROW = 20;
export const PARSE_TIMEOUT_MS = 15_000;
