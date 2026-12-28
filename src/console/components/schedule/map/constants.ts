/**
 * The day map's tile provider (CARE-HOME-API §13.1): the ONE place that names it. The default is OpenStreetMap's own
 * server, whose usage policy limits heavy and commercial use; another provider is a build setting, not a code change:
 *   VITE_MAP_TILE_URL          the tile address with {z}, {x} and {y} (https only)
 *   VITE_MAP_TILE_PROVIDER     its name, as the settings card says it ("… sunucularından yüklenir")
 *   VITE_MAP_TILE_ATTRIBUTION  the credit line its terms require; shown on the map as plain text
 * All three or none: an address without a name and a credit line is ignored, so the map never draws uncredited tiles.
 * The CSP of render.yaml (`img-src`) must name the same host.
 */
export interface MapTiles {
  url: string;
  provider: string;
  /** Null = the translated OpenStreetMap credit (`dayMap.attribution`), linked to its copyright page. */
  attribution: string | null;
}
export const MAP_OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
const OSM_TILES: MapTiles = { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", provider: "OpenStreetMap", attribution: null };

const isTileUrl = (url: string): boolean => url.startsWith("https://") && ["{z}", "{x}", "{y}"].every((part) => url.includes(part));

export function resolveMapTiles(url: string | undefined, provider: string | undefined, attribution: string | undefined): MapTiles {
  const custom = { url: url?.trim() ?? "", provider: provider?.trim() ?? "", attribution: attribution?.trim() ?? "" };
  return isTileUrl(custom.url) && custom.provider !== "" && custom.attribution !== "" ? custom : OSM_TILES;
}

export const MAP_TILES = resolveMapTiles(import.meta.env.VITE_MAP_TILE_URL, import.meta.env.VITE_MAP_TILE_PROVIDER, import.meta.env.VITE_MAP_TILE_ATTRIBUTION);
export const MAP_TILE_URL = MAP_TILES.url;

const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The credit line Leaflet keeps on the map (it writes HTML, so every text is escaped here). `osmCredit` is the translated default. */
export const mapAttributionHtml = (tiles: MapTiles, osmCredit: string): string =>
  tiles.attribution === null ? `<a href="${MAP_OSM_COPYRIGHT_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(osmCredit)}</a>` : escapeHtml(tiles.attribution);
/**
 * The tile server refuses requests that carry no referrer. The console sends none anywhere else; a tile request names
 * the site only, never the page or its address.
 */
export const MAP_TILE_REFERRER_POLICY = "origin";
/** Street level stays out of reach: the server rounds the coordinates, the map does not zoom past this. */
export const MAP_MAX_ZOOM = 15;
export const MAP_INITIAL_MAX_ZOOM = 13;
export const MAP_MIN_ZOOM = 5;
export const MAP_FIT_PADDING = 32;
/** Marker colours by carer: the person tokens of the console, in turn. */
export const MAP_PERSON_TOKENS = ["--pc-person-0", "--pc-person-1", "--pc-person-2", "--pc-person-3"] as const;
