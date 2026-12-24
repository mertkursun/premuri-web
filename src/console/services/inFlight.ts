let controller = new AbortController();

/**
 * `fetch` for the Supabase client: data requests end with the session they were sent in, so an answer to one user can
 * never arrive on the screen of the next. Auth requests are left alone: the sign-out itself is one of them.
 */
export const sessionFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.includes("/auth/v1/")) return fetch(input, init);
  const own = init?.signal;
  return fetch(input, { ...init, signal: own ? AbortSignal.any([own, controller.signal]) : controller.signal });
};

export function abortInFlight(): void {
  controller.abort();
  controller = new AbortController();
}
