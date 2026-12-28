import { Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import { Button } from "../ui/Button";

const ACCEPT = ".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface FileDropProps {
  /** Name of the file on its way. */
  reading: string | null;
  onFiles: (files: readonly File[]) => void;
  onPaste: (text: string) => void;
  onCancel: () => void;
}

/** A real file input with a button; dropping a file and pasting rows are further ways to the same place. */
export function FileDrop({ reading, onFiles, onPaste, onCancel }: FileDropProps) {
  const { tx } = useImportText();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [isOver, setIsOver] = useState(false);
  const [text, setText] = useState("");
  return (
    <>
      <div
        className="pc-imp-drop"
        data-over={isOver || undefined}
        aria-busy={reading !== null}
        onDragOver={(event) => {
          event.preventDefault();
          setIsOver(reading === null);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsOver(false);
          if (reading === null) onFiles([...event.dataTransfer.files]);
        }}
      >
        <Upload size={24} aria-hidden="true" />
        <p role="status" className="pc-subtitle">{reading === null ? tx("file.drop") : tx("file.reading", { name: reading })}</p>
        {reading === null ? <p className="pc-caption" id={`${id}-limits`}>{tx("file.limits")}</p> : null}
        <input
          ref={input}
          className="pc-sr"
          type="file"
          tabIndex={-1}
          aria-label={tx("file.choose")}
          accept={ACCEPT}
          onChange={(event) => {
            onFiles([...(event.target.files ?? [])]);
            /* The same file, corrected in Excel, may be chosen again. */
            event.target.value = "";
          }}
        />
        {reading === null ? <Button aria-describedby={`${id}-limits`} onClick={() => input.current?.click()}>{tx("file.choose")}</Button> : <Button variant="outline" onClick={onCancel}>{tx("file.cancel")}</Button>}
      </div>
      <div className="pc-field">
        <label className="pc-field__label" htmlFor={`${id}-paste`}>{tx("file.paste")}</label>
        <textarea
          id={`${id}-paste`}
          className="pc-textarea"
          rows={3}
          spellCheck={false}
          value={text}
          disabled={reading !== null}
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text/plain");
            if (text !== "" || pasted.trim() === "") return;
            event.preventDefault();
            onPaste(pasted);
          }}
        />
        {text.trim() === "" ? null : <div className="pc-actions"><Button variant="soft" size="sm" onClick={() => onPaste(text)}>{tx("file.readPasted")}</Button></div>}
      </div>
    </>
  );
}
