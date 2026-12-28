import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { MAP_FIT_PADDING, MAP_INITIAL_MAX_ZOOM, MAP_MAX_ZOOM, MAP_MIN_ZOOM, MAP_TILE_REFERRER_POLICY, MAP_TILE_URL } from "./constants";

export interface MapPin { id: string; lat: number; lng: number; label: string; text: string; colorToken: string }
interface LeafletMapProps {
  pins: readonly MapPin[];
  /** HTML of the tile provider's credit line, already escaped (`mapAttributionHtml`). Never empty: the terms of every provider require it. */
  attribution: string;
  ariaLabel: string;
}

/**
 * The only file that imports leaflet (see the isolation test); loaded on demand. Markers are drawn with `divIcon`, so
 * no marker image is fetched; the tiles are the one outside request, and the attribution stays on the map.
 */
export default function LeafletMap({ pins, attribution, ariaLabel }: LeafletMapProps) {
  const holder = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!holder.current) return undefined;
    const created = L.map(holder.current, { maxZoom: MAP_MAX_ZOOM, minZoom: MAP_MIN_ZOOM, attributionControl: true });
    L.tileLayer(MAP_TILE_URL, { maxZoom: MAP_MAX_ZOOM, attribution, referrerPolicy: MAP_TILE_REFERRER_POLICY }).addTo(created);
    map.current = created;
    layer.current = L.layerGroup().addTo(created);
    return () => {
      created.remove();
      map.current = null;
      layer.current = null;
    };
  }, [attribution]);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    for (const pin of pins) {
      const icon = L.divIcon({ className: "pc-map__pin", html: `<span style="background: var(${pin.colorToken})">${pin.label}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      // Leaflet sets a string tooltip as HTML; names are free text, so hand it a text node instead.
      const tip = document.createElement("span");
      tip.textContent = pin.text;
      L.marker([pin.lat, pin.lng], { icon, title: pin.text, alt: pin.text, keyboard: true }).bindTooltip(tip).addTo(layer.current);
    }
    if (pins.length > 0) map.current.fitBounds(L.latLngBounds(pins.map((pin) => [pin.lat, pin.lng] as [number, number])), { maxZoom: MAP_INITIAL_MAX_ZOOM, padding: [MAP_FIT_PADDING, MAP_FIT_PADDING] });
  }, [pins]);

  return <div ref={holder} className="pc-map__canvas" role="application" aria-label={ariaLabel} />;
}
