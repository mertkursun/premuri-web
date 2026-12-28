import { Fragment, type ReactNode } from "react";
import { parseGuide, type Item } from "../../lib/assist/markdown";

/** `**bold**` and `` `code` `` only: what the guide uses. No HTML is ever built from the text. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index}>{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function List({ items }: { items: Item[] }) {
  const Tag = items[0]?.ordered ? "ol" : "ul";
  return (
    <Tag>
      {items.map((item, index) => (
        <li key={index}>
          {inline(item.text)}
          {item.children.length > 0 ? <List items={item.children} /> : null}
        </li>
      ))}
    </Tag>
  );
}

export function GuideText({ body }: { body: string }) {
  return (
    <div className="pc-guide" lang="tr">
      {parseGuide(body).map((block, index) => {
        if (block.type === "p") return <p key={index}>{inline(block.text)}</p>;
        if (block.type === "quote") return <blockquote key={index}>{inline(block.text)}</blockquote>;
        if (block.type === "list") return <List key={index} items={block.items} />;
        const [head = [], ...rest] = block.rows;
        return (
          <div key={index} className="pc-guide__table" tabIndex={0}>
            <table>
              <thead><tr>{head.map((cell, at) => <th key={at} scope="col">{inline(cell)}</th>)}</tr></thead>
              <tbody>{rest.map((row, at) => <tr key={at}>{row.map((cell, column) => <td key={column}>{inline(cell)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
