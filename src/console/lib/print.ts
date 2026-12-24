/** Opens the print dialog for one report: the mark keeps any other report on the page off the paper (records.css). */
export function printReport(element: HTMLElement | null): void {
  if (!element) return;
  element.setAttribute("data-printing", "");
  /* Not after print(): Safari returns from it at once, while the dialog is still open. */
  window.addEventListener("afterprint", () => element.removeAttribute("data-printing"), { once: true });
  window.print();
}
