import { MAX_FILE_BYTES, PARSE_TIMEOUT_MS } from "./limits";
import type { FileErrorCode, SheetTable } from "./types";

/** The page's side of file reading. The reader itself is fetched with the worker, on the first file and not before. */
export type ParseRequest = { type: "file"; bytes: ArrayBuffer } | { type: "text"; text: string };
export type ParseReply = { ok: true; sheets: SheetTable[] } | { ok: false; code: FileErrorCode; count?: number };
/** `bytes` is what the fingerprint is made of. */
export type ParsedSource = { ok: true; sheets: SheetTable[]; bytes: Uint8Array<ArrayBuffer> } | { ok: false; code: FileErrorCode; count?: number };

type WorkerLike = Pick<Worker, "postMessage" | "terminate" | "onmessage" | "onerror">;
const createWorker = (): WorkerLike => new Worker(new URL("./parse.worker.ts", import.meta.url), { type: "module" });

function ask(request: ParseRequest, makeWorker: () => WorkerLike, timeoutMs: number): Promise<ParseReply> {
  return new Promise((resolve) => {
    let worker: WorkerLike;
    try {
      worker = makeWorker();
    } catch {
      resolve({ ok: false, code: "FILE_UNREADABLE" });
      return;
    }
    const settle = (reply: ParseReply) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(reply);
    };
    const timer = setTimeout(() => settle({ ok: false, code: "FILE_TIMEOUT" }), timeoutMs);
    worker.onmessage = (event: MessageEvent<ParseReply>) => settle(event.data);
    worker.onerror = () => settle({ ok: false, code: "FILE_UNREADABLE" });
    worker.postMessage(request);
  });
}

/** Never throws. The size is looked at before the file is read into memory. */
export async function parseFile(file: Blob, makeWorker: () => WorkerLike = createWorker, timeoutMs = PARSE_TIMEOUT_MS): Promise<ParsedSource> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, code: "FILE_TOO_LARGE", count: file.size };
  if (file.size === 0) return { ok: false, code: "FILE_EMPTY" };
  try {
    const bytes = await file.arrayBuffer();
    const reply = await ask({ type: "file", bytes }, makeWorker, timeoutMs);
    return reply.ok ? { ...reply, bytes: new Uint8Array(bytes) } : reply;
  } catch {
    return { ok: false, code: "FILE_UNREADABLE" };
  }
}

export async function parsePaste(text: string, makeWorker: () => WorkerLike = createWorker, timeoutMs = PARSE_TIMEOUT_MS): Promise<ParsedSource> {
  if (text.trim() === "") return { ok: false, code: "FILE_EMPTY" };
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_FILE_BYTES) return { ok: false, code: "FILE_TOO_LARGE", count: bytes.length };
  const reply = await ask({ type: "text", text }, makeWorker, timeoutMs);
  return reply.ok ? { ...reply, bytes } : reply;
}
