/** A client that only records what the services send (CH143: console service contracts). */
export type Sent = unknown[];

/** Just enough for every auth service to read its answer; one stale factor shows the cleanup call. */
const AUTH_DATA = {
  session: null,
  user: null,
  id: "factor-new",
  all: [{ id: "factor-old", factor_type: "totp", status: "unverified" }],
  totp: { qr_code: "qr", secret: "s", uri: "u" },
  codes: [],
  remaining: 0,
};

type Reply = { data: unknown; error: null; count: number };

export function createRecorder(replies: Record<string, unknown> = {}) {
  const sent: Sent[] = [];
  const reply = (key: string): Reply => ({ data: replies[key] ?? [], error: null, count: 0 });

  /** Every chained method is appended to the same entry, which is what goes over the wire. */
  const builder = (entry: Sent, key: string): unknown => {
    const proxy: unknown = new Proxy(
      {},
      {
        get(_target, property) {
          if (property === "then") {
            return (resolve: (value: Reply) => unknown) => resolve(reply(key));
          }
          return (...args: unknown[]) => {
            entry.push([String(property), ...args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  const start = (key: string, ...head: unknown[]) => {
    const entry: Sent = [head];
    sent.push(entry);
    return builder(entry, key);
  };
  const authCalls = (prefix: string) =>
    new Proxy({} as Record<string, unknown>, {
      get(_target, property) {
        if (property === "mfa" || property === "recoveryCodes") {
          return authCalls(`${prefix}.${property}`);
        }
        return async (...args: unknown[]) => {
          sent.push([[`${prefix}.${String(property)}`, ...args]]);
          return { data: AUTH_DATA, error: null };
        };
      },
    });

  const client = {
    rpc: (name: string, args?: unknown) => start(name, "rpc", name, args),
    from: (table: string) => start(table, "from", table),
    functions: {
      invoke: async (name: string, options: unknown) => {
        sent.push([["invoke", name, options]]);
        return { data: replies[name] ?? {}, error: null };
      },
    },
    auth: authCalls("auth"),
    channel: (name: string) => start(name, "channel", name),
    removeChannel: async () => undefined,
  };
  return { client, sent };
}
