/** Delimited text (CSV, or cells pasted from a spreadsheet) to records. No library: quotes, doubled quotes, line breaks inside a cell. */
const DELIMITERS = ["\t", ";", ","] as const;
type Delimiter = (typeof DELIMITERS)[number];
const SAMPLE_RECORDS = 25;

/** Reads until the end or until `maxRecords`. */
export function parseDelimited(text: string, delimiter: string, maxRecords = Infinity): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let isQuoted = false;
  const endRecord = () => {
    records.push([...record, cell]);
    record = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else isQuoted = false;
    } else if (char === '"' && cell.trim() === "") {
      isQuoted = true;
      cell = "";
    } else if (char === delimiter) {
      record.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      endRecord();
      if (records.length >= maxRecords) return records;
    } else cell += char;
  }
  if (cell !== "" || record.length > 0) endRecord();
  return records;
}

/** Share of the sampled records that have the most common number of cells, and that number. */
function score(text: string, delimiter: Delimiter): { share: number; columns: number } {
  const widths = parseDelimited(text, delimiter, SAMPLE_RECORDS).filter((record) => record.some((cell) => cell.trim() !== "")).map((record) => record.length);
  const count = (width: number) => widths.filter((other) => other === width).length;
  const columns = widths.reduce((best, width) => (count(width) > count(best) || (count(width) === count(best) && width > best) ? width : best), 1);
  return { share: widths.length === 0 ? 0 : count(columns) / widths.length, columns };
}

/** An address may hold commas in a file separated by semicolons: the delimiter that cuts the lines most evenly wins. */
export function sniffDelimiter(text: string): Delimiter {
  const scored = DELIMITERS.map((delimiter) => ({ delimiter, ...score(text, delimiter) })).filter((item) => item.columns > 1);
  return scored.sort((a, b) => b.share - a.share || b.columns - a.columns)[0]?.delimiter ?? ";";
}

export function readDelimited(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  /* Excel's own first line, "sep=;". It is kept as an empty record so that row numbers match the file. */
  const directive = /^sep=(.)\r?\n/i.exec(text);
  if (directive?.[1]) return [[], ...parseDelimited(text.slice(directive[0].length), directive[1])];
  return parseDelimited(text, sniffDelimiter(text));
}
