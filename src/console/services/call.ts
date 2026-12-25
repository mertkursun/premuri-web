import { toOrgError } from "./errors";
import type { OrgResult } from "./orgSession";

/** Shared plumbing of the service modules: runs a request, narrows its answer, never throws. */
export type Row = Record<string, unknown>;
interface Reply { data: unknown; error: unknown }

export const isRow = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
export const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
export const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
/** `numeric` and `bigint` columns may arrive as text. */
export const numeric = (value: unknown): number | null => (typeof value === "string" && value.trim() !== "" ? num(Number(value)) : num(value));
export const oneOf = <T extends string>(allowed: readonly T[], value: unknown): T | null => allowed.find((item) => item === value) ?? null;

/** An answer with a field nobody agreed on is refused, never read around. */
export const hasOnly = (row: Row, allowed: readonly string[]): boolean => Object.keys(row).every((key) => allowed.includes(key));

/** Parses every element; one that does not fit fails the whole list (null). */
export function strict<T>(value: unknown, parse: (row: Row) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const parsed = value.map((item) => (isRow(item) ? parse(item) : null));
  return parsed.every((item): item is T => item !== null) ? parsed : null;
}

/** Parses every element; an element that does not fit is dropped, never guessed. */
export const list = <T>(value: unknown, parse: (row: Row) => T | null): T[] =>
  Array.isArray(value) ? value.flatMap((item) => (isRow(item) ? (parse(item) ?? []) : []) as T[]) : [];

/** An embedded to-one relation arrives as an object, or as a one-element array without generated types. */
export function embedded(value: unknown): Row | null {
  const row = Array.isArray(value) ? value[0] : value;
  return isRow(row) ? row : null;
}

/** The server gives up on a lock after 0.7 s; most writes that hold one are over by then. */
export const BUSY_PAUSE_MS = 1500;

/**
 * Runs a request once more when the server says ORG_BUSY: somebody else was writing, nothing of this request was done.
 * Only this code. After a lost connection the first try may have worked, so nothing else is ever repeated.
 */
export async function retryBusy<T>(attempt: () => Promise<OrgResult<T>>): Promise<OrgResult<T>> {
  const first = await attempt();
  if (first.ok || first.error.code !== "ORG_BUSY") return first;
  await new Promise((resolve) => setTimeout(resolve, BUSY_PAUSE_MS));
  return attempt();
}

/** `parse` returns null when the answer does not have the agreed shape: that is a failure, not an empty screen. */
export const run = <T>(request: () => PromiseLike<Reply>, parse: (data: unknown) => T | null): Promise<OrgResult<T>> => retryBusy(() => runOnce(request, parse));

async function runOnce<T>(request: () => PromiseLike<Reply>, parse: (data: unknown) => T | null): Promise<OrgResult<T>> {
  try {
    const { data, error } = await request();
    if (error) return { ok: false, error: toOrgError(error) };
    const value = parse(data);
    return value === null ? { ok: false, error: toOrgError(null) } : { ok: true, data: value };
  } catch (error: unknown) {
    return { ok: false, error: toOrgError(error) };
  }
}

/** For calls whose answer carries nothing the console uses. */
export const done = (): true => true;

const PAGE = 1000;
const MAX_PAGES = 20;
/** What `runPaged` reads at most; an export that reaches it says so. */
export const MAX_ROWS = PAGE * MAX_PAGES;

/** `isTruncated`: the table had more rows than `MAX_ROWS`, so `data` is not the whole of it. */
export type PagedResult<T> = OrgResult<T[]> & { isTruncated?: boolean };

/** Reads a table page by page (PostgREST returns at most 1000 rows per request). A read that stops at the ceiling says so. */
export async function runPaged<T>(request: (from: number, to: number) => PromiseLike<Reply>, parse: (row: Row) => T | null): Promise<PagedResult<T>> {
  let rows: T[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE;
    const result = await run(
      () => request(from, from + PAGE - 1),
      (data) => (Array.isArray(data) ? { size: data.length, rows: list(data, parse) } : null),
    );
    if (!result.ok) return result;
    rows = [...rows, ...result.data.rows];
    if (result.data.size < PAGE) return { ok: true, data: rows };
  }
  /* The last page allowed came back full: whatever lies behind it was not read. */
  return { ok: true, data: rows, isTruncated: true };
}

/** React Query wants a rejection: throws the mapped `OrgError`. */
export async function orThrow<T>(result: Promise<OrgResult<T>>): Promise<T> {
  const value = await result;
  if (!value.ok) throw value.error;
  return value.data;
}

export interface Paged<T> { rows: T[]; isTruncated: boolean }
/** `orThrow` for a paged read whose screen says when the ceiling was reached. */
export async function orThrowPaged<T>(result: Promise<PagedResult<T>>): Promise<Paged<T>> {
  const value = await result;
  if (!value.ok) throw value.error;
  return { rows: value.data, isTruncated: value.isTruncated === true };
}
