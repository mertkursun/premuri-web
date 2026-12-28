import type { ImportKind } from "../../services/importContract";
import { importFold, words } from "./normalize";
import type { Field, LockReason } from "./types";

/**
 * Column headers the import knows, Turkish and English side by side (CONSOLE-IMPORT-PLAN §4). This is not a translation:
 * an English console reads a Turkish file and the other way round. Compared after `importFold`.
 */
interface Entry { field: Field; names: readonly string[]; /** Also seen for something else: offered, never taken for granted. */ hints?: readonly string[] }

const PLACE: readonly Entry[] = [
  { field: "unit", names: ["birim", "birim adı", "kat", "kat adı", "blok", "blok adı", "servis", "servis adı", "unit", "unit name", "floor", "ward", "block"] },
  { field: "room", names: ["oda", "oda no", "oda numarası", "oda adı", "room", "room no", "room number", "room name"] },
  { field: "bed", names: ["yatak", "yatak no", "yatak numarası", "yatak adı", "bed", "bed no", "bed number", "bed label"] },
];
const NAMES: readonly Entry[] = [
  { field: "full_name", names: ["ad soyad", "adı soyadı", "ad soyadı", "isim soyisim", "ismi soyismi", "ad ve soyad", "hasta", "hasta adı", "hastanın adı", "hasta adı soyadı", "hasta ad soyad", "hastanın adı soyadı", "sakin", "sakin adı", "sakinin adı", "sakin adı soyadı", "sakin ad soyad", "sakinin adı soyadı", "full name", "name", "name surname", "patient", "patient name", "resident", "resident name"] },
  { field: "first_name", names: ["ad", "adı", "isim", "ismi", "first name", "given name", "forename"] },
  { field: "last_name", names: ["soyad", "soyadı", "soyisim", "soyismi", "last name", "surname", "family name"] },
  { field: "external_ref", names: ["dosya no", "dosya numarası", "kurum no", "kurum numarası", "hasta no", "hasta numarası", "sakin no", "sakin numarası", "protokol no", "protokol", "kayıt no", "ref", "ref no", "reference", "file no", "file number", "id", "patient id", "resident id"], hints: ["no", "sıra no"] },
];
const contactEntries = (n: 1 | 2): readonly Entry[] => {
  const order = n === 1 ? ["1", "birinci"] : ["2", "ikinci"];
  const numbered = (names: readonly string[]) => order.flatMap((mark) => names.map((name) => `${mark} ${name}`));
  const [tr, en] = [["yakın", "yakını", "yakın adı", "yakının adı", "yakın adı soyadı", "yakın ad soyad", "yakının adı soyadı"], ["relative", "relative name", "next of kin", "contact", "contact name"]];
  const relation = ["yakınlık", "yakınlığı", "yakınlık derecesi", "yakınlık durumu", "relation", "relationship"];
  const phone = ["yakın tel", "yakın telefon", "yakın telefonu", "yakın telefon no", "yakının telefonu", "yakın gsm", "yakın cep", "yakını tel", "yakını telefon", "relative phone", "contact phone", "next of kin phone"];
  const own = n === 1;
  const extra = own ? ["vasi", "vasisi", "vasi adı", "vasi adı soyadı", "refakatçi", "refakatçi adı", "sorumlu yakını", "guardian"] : [];
  const suffixed = (names: readonly string[]) => names.map((name) => `${name} ${n}`);
  return [
    { field: `contact${n}_name`, names: [...(own ? [...tr, ...en] : []), ...numbered([...tr, ...en]), ...suffixed([...tr, ...en]), ...extra] },
    { field: `contact${n}_relation`, names: [...(own ? relation : []), ...numbered([...relation, "yakın yakınlık", "yakın yakınlığı", "yakınlık derecesi"]), ...suffixed(relation)] },
    { field: `contact${n}_phone`, names: [...(own ? [...phone, "vasi tel", "vasi telefon", "vasi telefonu", "guardian phone"] : []), ...numbered([...phone, "telefon", "tel"]), ...suffixed(phone)] },
  ];
};

export const DICTIONARY: Record<ImportKind, readonly Entry[]> = {
  structure: [
    ...PLACE,
    { field: "unit_kind", names: ["birim türü", "birim tipi", "unit type", "unit kind"] },
    { field: "service_type", names: ["hizmet türü", "hizmet tipi", "service type", "service"] },
    { field: "room_capacity", names: ["oda kapasitesi", "kapasite", "kişi sayısı", "oda kişi sayısı", "capacity", "room capacity"] },
    { field: "bed_count", names: ["yatak sayısı", "yatak adedi", "toplam yatak", "beds", "bed count", "number of beds"] },
  ],
  residents: [
    ...NAMES, ...PLACE,
    { field: "birth_year", names: ["doğum yılı", "doğum tarihi", "d tarihi", "doğum", "birth year", "year of birth", "date of birth", "birth date", "dob"] },
    { field: "gender", names: ["cinsiyet", "cinsiyeti", "gender", "sex"] },
    ...contactEntries(1), ...contactEntries(2),
  ],
  patients: [
    ...NAMES,
    { field: "address", names: ["adres", "adresi", "ev adresi", "açık adres", "address", "home address"] },
    { field: "area", names: ["bölge", "bölgesi", "ilçe", "ilçesi", "mahalle", "semt", "area", "district", "region"] },
    ...contactEntries(1), ...contactEntries(2),
  ],
  contacts: [
    { field: "person_ref", names: ["dosya no", "dosya numarası", "kurum no", "kurum numarası", "hasta no", "sakin no", "protokol no", "hasta dosya no", "sakin dosya no", "file no", "file number", "patient id", "resident id", "ref", "ref no"], hints: ["id", "no"] },
    { field: "person_name", names: ["hasta", "hasta adı", "hastanın adı", "hasta adı soyadı", "hasta ad soyad", "hastanın adı soyadı", "sakin", "sakin adı", "sakinin adı", "sakin adı soyadı", "sakin ad soyad", "sakinin adı soyadı", "patient", "patient name", "resident", "resident name"] },
    { field: "contact_name", names: ["yakın", "yakını", "yakın adı", "yakının adı", "yakın adı soyadı", "yakın ad soyad", "yakının adı soyadı", "contact", "contact name", "relative", "relative name", "next of kin"], hints: ["ad soyad", "adı soyadı", "vasi", "vasi adı", "full name", "name"] },
    { field: "relation", names: ["yakınlık", "yakınlığı", "yakınlık derecesi", "derecesi", "akrabalık", "relation", "relationship"] },
    { field: "phone", names: ["telefon", "telefonu", "telefon no", "telefon numarası", "tel", "tel no", "cep", "cep telefonu", "cep tel", "gsm", "gsm no", "yakın telefonu", "yakın tel", "phone", "phone number", "mobile", "mobile phone", "contact phone"] },
    { field: "is_primary", names: ["birincil", "birincil yakın", "öncelikli", "primary", "primary contact", "is primary"] },
  ],
  staff: [
    { field: "email", names: ["e posta", "e posta adresi", "eposta", "mail", "mail adresi", "e mail", "email", "email address"] },
    { field: "role", names: ["görev", "görevi", "unvan", "unvanı", "ünvan", "ünvanı", "rol", "pozisyon", "role", "title", "job title", "position"] },
    { field: "full_name", names: ["ad soyad", "adı soyadı", "isim soyisim", "personel", "personel adı", "personel adı soyadı", "çalışan", "full name", "name", "staff name", "employee"], hints: ["ad", "isim"] },
  ],
};

/** Headers whose column stays closed (§4.5). Looked at before anything else, so no later rule can open one. */
const LOCKS: readonly (readonly [LockReason, RegExp])[] = [
  ["identity", /\b(t c|tc|tckn|tc(no|kimlik\w*)|tckim\w*|kimlik\w*|kimli[gk]\w*|pasaport\w*|passport|sgk\w*|ssn|nhs|vkn|identity|national (id|number|no)|social security|insurance (no|number))\b/],
  ["health", /\b(tani(si|lar|lari)?|teshis\w*|diagnos\w*|hastali[kg]\w*|disease\w*|illness\w*|alerji\w*|allerg\w*|kan|blood|ilac\w*|medicat\w*|medicines?|drugs?|recete\w*|prescription\w*|doz\w*|dose|dosage|rapor\w*|(medical )?report\w*|bakim (derece|seviye|duzey)\w*|care (level|grade|degree)|engel\w*|disab\w*|saglik\w*|health|tibbi|medical|ameliyat\w*|kronik|chronic)\b/],
  ["note", /\b(not|notu|notlar|notlari|notes?|aciklama\w*|gozlem\w*|observations?|comments?|remarks?|descriptions?|dusunceler)\b/],
  ["finance", /\b(maas\w*|ucret\w*|salary|wage|iban|banka?|bank|hesap no|account (no|number))\b/],
];
export function lockOf(header: string): LockReason | null {
  const text = words(header).join(" ");
  return LOCKS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
}

/** Words too common to recognise a header by; a longer name that holds one still counts. */
const TOO_COMMON = new Set(["ad", "adi", "isim", "ismi", "name", "no", "id", "ref", "hasta", "sakin", "patient", "resident", "yakin", "yakini", "contact", "relative", "personel", "calisan", "employee", "service", "title", "cep", "position", "protokol", "reference", "dogum", "derecesi", "employee"]);
const RELATIVE = /^(yakin\w*|vasi\w*|refakatci\w*|relative|contact|guardian|kin)$/;
export const ROOM_WORD = /^(oda|room)/;
export const BED_WORD = /^(yatak|bed)/;
const isAboutRelative = (field: Field): boolean => /^(contact\d?_|relation|phone|is_primary)/.test(field);

interface Name { field: Field; key: string; text: string; size: number; isHint: boolean }
const NAME_LISTS = new Map<ImportKind, readonly Name[]>();
function namesOf(kind: ImportKind): readonly Name[] {
  const known = NAME_LISTS.get(kind);
  if (known) return known;
  const toName = (field: Field, isHint: boolean) => (name: string): Name => ({ field, isHint, key: importFold(name), text: words(name).join(" "), size: words(name).length });
  const list = DICTIONARY[kind].flatMap(({ field, names, hints = [] }) => [...names.map(toName(field, false)), ...hints.map(toName(field, true))]);
  NAME_LISTS.set(kind, list);
  return list;
}

export interface Recognised { field: Field; isExact: boolean }
/** The whole header is a known name: `isExact`. A known name inside a longer header: a suggestion, the longest one first. */
export function recognise(kind: ImportKind, header: string): Recognised | null {
  const key = importFold(header);
  if (key === "") return null;
  const names = namesOf(kind);
  const whole = names.find((name) => name.key === key);
  if (whole) return { field: whole.field, isExact: !whole.isHint };
  const parts = words(header);
  const text = ` ${parts.join(" ")} `;
  const isRelative = parts.some((part) => RELATIVE.test(part));
  const inside = names
    .filter((name) => !TOO_COMMON.has(name.text) && text.includes(` ${name.text} `) && (!isRelative || isAboutRelative(name.field)))
    .sort((a, b) => b.size - a.size || b.text.length - a.text.length)[0];
  if (!inside) return null;
  /* "Oda/Yatak": one column for both is offered as the room (`mapHints` says why). */
  return { field: inside.field === "bed" && parts.some((part) => ROOM_WORD.test(part)) ? "room" : inside.field, isExact: false };
}

const PLAIN_PHONE = new Set(["telefon", "telefonu", "telefonno", "telefonnumarasi", "tel", "telno", "cep", "ceptelefonu", "ceptel", "gsm", "gsmno", "phone", "phonenumber", "mobile"]);
export const isPlainPhone = (header: string): boolean => PLAIN_PHONE.has(importFold(header));
