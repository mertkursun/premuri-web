import { Search } from "lucide-react";

interface SearchFieldProps { id: string; label: string; value: string; onChange: (value: string) => void }

export function SearchField({ id, label, value, onChange }: SearchFieldProps) {
  return (
    <div className="pc-search">
      <Search size={18} aria-hidden="true" />
      <input id={id} type="search" aria-label={label} placeholder={label} value={value} autoComplete="off" onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
