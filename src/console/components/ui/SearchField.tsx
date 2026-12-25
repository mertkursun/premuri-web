import { Search } from "lucide-react";

interface SearchFieldProps { id: string; label: string; value: string; onChange: (value: string) => void; maxLength?: number }

export function SearchField({ id, label, value, onChange, maxLength }: SearchFieldProps) {
  return (
    <div className="pc-search">
      <Search size={18} aria-hidden="true" />
      <input id={id} type="search" aria-label={label} placeholder={label} value={value} autoComplete="off" maxLength={maxLength} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
