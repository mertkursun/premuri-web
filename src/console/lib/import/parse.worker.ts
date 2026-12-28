import type { ParseReply, ParseRequest } from "./parseFile";
import { readTable, readText } from "./readTable";
import { FileError } from "./types";

/** A module worker from the site's own address: the Content-Security-Policy needs no `blob:`. One file, then it is closed. */
interface WorkerScope { onmessage: ((event: MessageEvent<ParseRequest>) => void) | null; postMessage: (reply: ParseReply) => void }
const scope = self as unknown as WorkerScope;

scope.onmessage = ({ data }) => {
  const reading = async () => (data.type === "file" ? readTable(new Uint8Array(data.bytes)) : readText(data.text));
  reading().then(
    (sheets) => scope.postMessage({ ok: true, sheets }),
    /* Only a code and a number go back: a message could carry text of the file. */
    (error: unknown) => scope.postMessage(error instanceof FileError ? { ok: false, code: error.code, ...(error.count === undefined ? {} : { count: error.count }) } : { ok: false, code: "FILE_UNREADABLE" }),
  );
};
