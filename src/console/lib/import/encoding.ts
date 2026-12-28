import { FileError } from "./types";

/** Bytes of a CSV file to text: UTF-8, Excel's "Unicode text" (UTF-16), otherwise Windows-1254 (Turkish Excel). */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  /* A text file has no zero bytes: this is a picture, a PDF or another program's file. */
  if (bytes.includes(0)) throw new FileError("FILE_TYPE");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1254").decode(bytes);
  }
}
