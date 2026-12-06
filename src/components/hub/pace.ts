/**
 * Capture aid, development only: `?slow=4` stretches the timed camera moves (flights, a story coming out of its house) so that a
 * slow software renderer can sample them densely. Always 1 in a production build.
 */
const asked = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get("slow")) : 1;
export const PACE = Number.isFinite(asked) && asked >= 1 ? asked : 1;
