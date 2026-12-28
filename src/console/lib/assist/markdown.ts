/** The block shapes the guide uses; rendered as elements, never as HTML. */
export interface Item { text: string; ordered: boolean; children: Item[] }
export type Block = { type: "p"; text: string } | { type: "quote"; text: string } | { type: "list"; items: Item[] } | { type: "table"; rows: string[][] };

const ITEM = /^(\s*)(-|\d+\.)\s+(.*)$/;

export function parseGuide(body: string): Block[] {
  const blocks: Block[] = [];
  let isOpen = false;
  for (const line of body.split("\n")) {
    const last = isOpen ? blocks.at(-1) : undefined;
    const item = ITEM.exec(line);
    if (line.trim() === "") {
      isOpen = false;
      continue;
    }
    if (item) {
      const [, indent = "", mark = "-", text = ""] = item;
      const entry: Item = { text, ordered: mark !== "-", children: [] };
      if (last?.type === "list") {
        const parent = indent.length >= 2 ? last.items.at(-1) : undefined;
        (parent ? parent.children : last.items).push(entry);
      } else blocks.push({ type: "list", items: [entry] });
    } else if (line.startsWith("|")) {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
      if (last?.type === "table") last.rows.push(cells);
      else blocks.push({ type: "table", rows: [cells] });
    } else if (line.startsWith(">")) {
      const text = line.replace(/^>\s?/, "");
      if (last?.type === "quote") last.text += ` ${text}`;
      else blocks.push({ type: "quote", text });
    } else if (last?.type === "list" && /^\s+/.test(line)) {
      const item = last.items.at(-1);
      const target = item?.children.at(-1) ?? item;
      if (target) target.text += ` ${line.trim()}`;
    } else if (last?.type === "p") {
      last.text += ` ${line.trim()}`;
    } else blocks.push({ type: "p", text: line.trim() });
    isOpen = true;
  }
  return blocks;
}
