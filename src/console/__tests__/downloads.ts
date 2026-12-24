/** Catches what the page hands to the browser as a file. */
export function captureDownloads() {
  const files: { name: string; blob: Blob }[] = [];
  let last: Blob | null = null;
  URL.createObjectURL = (blob: Blob | MediaSource) => {
    last = blob as Blob;
    return "blob:test";
  };
  URL.revokeObjectURL = () => undefined;
  HTMLAnchorElement.prototype.click = function click() {
    if (last) files.push({ name: this.download, blob: last });
  };
  /** The bytes as text; the byte order mark stays visible. */
  const read = async (index = 0): Promise<string> => new TextDecoder("utf-8", { ignoreBOM: true }).decode(await (files[index] as { blob: Blob }).blob.arrayBuffer());
  return { files, read };
}
