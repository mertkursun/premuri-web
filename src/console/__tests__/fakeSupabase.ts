type Row = Record<string, unknown>;
type Reply = { data: unknown; error: unknown; count?: number };
type Handler = (args: Row) => unknown;

/** An RPC or function handler throws this to answer with a database error. */
export class DbError extends Error {
  readonly code: string;
  constructor(message: string, code = "P0001") {
    super(message);
    this.code = code;
  }
}

/** In-memory stand-in for the client, so screens are tested through the real services: names, parameters and parsing included. */
export function createFake() {
  const state = {
    tables: {} as Record<string, Row[]>,
    rpcs: {} as Record<string, Handler>,
    failing: new Set<string>(),
    invoke: (async () => ({ data: null, error: null })) as (name: string, body: unknown) => Promise<{ data: unknown; error: unknown }>,
    calls: [] as { name: string; args: unknown }[],
    reads: [] as string[],
    /** Table writes, in order; `onWrite` may throw a DbError or answer with false (row security hid the row). */
    writes: [] as { table: string; kind: "insert" | "update"; values: Row; ids: unknown[] }[],
    onWrite: (() => undefined) as (table: string, values: Row) => void | false,
    /** Storage calls land in `calls` as `storage.upload` / `storage.remove`; this answers them (an error object refuses, a throw is a lost connection). */
    onStorage: (() => null) as (kind: "upload" | "remove" | "download", path: string) => unknown,
    channel: null as null | { filter: Row; change: () => void; status: (value: string) => void },
    removed: 0,
  };

  function query(table: string) {
    state.reads.push(table);
    let rows = [...(state.tables[table] ?? [])];
    let isHead = false;
    let isSingle = false;
    let write: { kind: "insert" | "update"; values: Row } | null = null;
    const keep = (column: string, test: (value: unknown) => boolean) => {
      if (!column.includes(".")) rows = rows.filter((row) => test(row[column] ?? null));
      return builder;
    };
    const applyWrite = ({ kind, values }: { kind: "insert" | "update"; values: Row }): Reply => {
      try {
        if (state.onWrite(table, values) === false) return { data: [], error: null };
      } catch (error: unknown) {
        return { data: null, error };
      }
      const created = kind === "insert" ? [{ id: `new-${state.writes.length + 1}`, status: "scheduled", ...values }] : rows.map((row) => ({ ...row, ...values }));
      const all = state.tables[table] ?? [];
      state.tables[table] = kind === "insert" ? [...all, ...created] : all.map((row) => created.find((next) => next.id === row.id) ?? row);
      state.writes.push({ table, kind, values, ids: created.map((row) => row.id) });
      return { data: created, error: null };
    };
    const builder = {
      insert: (values: Row) => {
        write = { kind: "insert", values };
        return builder;
      },
      update: (values: Row) => {
        write = { kind: "update", values };
        return builder;
      },
      select: (_columns: string, options?: { head?: boolean }) => {
        isHead = options?.head ?? false;
        return builder;
      },
      eq: (column: string, value: unknown) => keep(column, (v) => v === value),
      neq: (column: string, value: unknown) => keep(column, (v) => v !== value),
      is: (column: string, value: unknown) => keep(column, (v) => v === value),
      in: (column: string, values: unknown[]) => keep(column, (v) => values.includes(v)),
      gt: (column: string, value: string) => keep(column, (v) => String(v) > value),
      gte: (column: string, value: string) => keep(column, (v) => String(v) >= value),
      lt: (column: string, value: string | number) => keep(column, (v) => (typeof value === "number" ? Number(v) < value : String(v) < value)),
      lte: (column: string, value: string) => keep(column, (v) => String(v) <= value),
      /* Only numbered rows (the audit log) are sorted; every other test writes its rows in the order it wants. */
      order: (column: string, options?: { ascending?: boolean }) => {
        const sign = options?.ascending === false ? -1 : 1;
        if (column === "id" && rows.every((row) => typeof row.id === "number")) rows = [...rows].sort((a, b) => sign * (Number(a.id) - Number(b.id)));
        return builder;
      },
      limit: (size: number) => {
        rows = rows.slice(0, size);
        return builder;
      },
      range: (from: number, to: number) => {
        rows = rows.slice(from, to + 1);
        return builder;
      },
      maybeSingle: () => {
        isSingle = true;
        return builder;
      },
      then: (resolve: (reply: Reply) => unknown) => {
        if (state.failing.has(table)) return Promise.resolve(resolve({ data: null, error: { code: "08006", message: "down" } }));
        if (write) return Promise.resolve(resolve(applyWrite(write)));
        return Promise.resolve(resolve({ data: isHead ? null : isSingle ? (rows[0] ?? null) : rows, error: null, count: rows.length }));
      },
    };
    return builder;
  }

  const client = {
    from: query,
    rpc: async (name: string, args: Row): Promise<Reply> => {
      state.calls.push({ name, args });
      const handler = state.rpcs[name];
      if (!handler) return { data: null, error: { code: "PGRST202", message: `no function ${name}` } };
      try {
        return { data: (await handler(args)) ?? null, error: null };
      } catch (error: unknown) {
        return { data: null, error };
      }
    },
    functions: {
      invoke: async (name: string, options: { body: unknown }) => {
        state.calls.push({ name, args: options.body });
        return state.invoke(name, options.body);
      },
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, file: { type: string; size: number }, options?: { contentType?: string; upsert?: boolean }) => {
          state.calls.push({ name: "storage.upload", args: { bucket, path, type: file.type, size: file.size, contentType: options?.contentType, upsert: options?.upsert } });
          const error = state.onStorage("upload", path);
          return { data: error ? null : { path }, error };
        },
        download: async (path: string) => {
          state.calls.push({ name: "storage.download", args: { bucket, path } });
          const error = state.onStorage("download", path);
          return { data: error ? null : new Blob(["x"], { type: "image/jpeg" }), error };
        },
        remove: async (paths: string[]) => {
          state.calls.push({ name: "storage.remove", args: { bucket, paths } });
          const error = state.onStorage("remove", paths[0] ?? "");
          return { data: error ? null : [], error };
        },
      }),
    },
    channel: () => {
      const channel = {
        on: (_event: string, filter: Row, change: () => void) => {
          state.channel = { filter, change, status: () => undefined };
          return channel;
        },
        subscribe: (status: (value: string) => void) => {
          if (state.channel) state.channel.status = status;
          return channel;
        },
      };
      return channel;
    },
    removeChannel: async () => {
      state.removed += 1;
    },
  };
  const callsOf = (name: string) => state.calls.filter((call) => call.name === name).map((call) => call.args);
  return { state, client, callsOf };
}
