const REVOKE_AFTER_MS = 60_000;

/** Hands a file to the browser. Nothing is stored on the server. */
export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}

export const downloadCsv = (name: string, text: string): void => downloadBlob(name, new Blob([text], { type: "text/csv;charset=utf-8" }));

/** Lower-case ASCII file name parts: "Sarmaşık Evde Bakım" → "sarmasik-evde-bakim". */
export function fileSlug(text: string): string {
  const plain = text.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/\p{M}/gu, "");
  return plain.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "premuri";
}
