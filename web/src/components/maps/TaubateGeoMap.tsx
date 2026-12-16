import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type {
  MapLensId,
  NeighborhoodGeoMetric,
  StoreGeoPoint,
} from "../../types/dashboard";

export interface TaubateGeoMapProps {
  store: StoreGeoPoint;
  neighborhoods: NeighborhoodGeoMetric[];
  activeLens: MapLensId;
  selectedId: string;
  onSelectNeighborhood: (id: string) => void;
}

const TAG_COLOR: Record<string, string> = {
  blue_ocean: "#059669",
  balanced: "#0284c7",
  core: "#004080",
  logistics_alert: "#e11d48",
};

function getCircleRadius(
  nb: NeighborhoodGeoMetric,
  lens: MapLensId,
  maxRev: number
): number {
  if (lens === "blue_ocean") {
    return Math.max(10, Math.min(24, 8 + (nb.blue_ocean_score / 100) * 18));
  }
  if (lens === "logistics") {
    const stress = Math.max(0, nb.avg_delivery_min - 15) / 35;
    return Math.max(10, Math.min(24, 10 + stress * 14));
  }
  const revRatio = maxRev > 0 ? Math.sqrt(nb.gross_revenue / maxRev) : 0.4;
  return Math.max(10, Math.min(24, 9 + revRatio * 15));
}

function getCircleColor(nb: NeighborhoodGeoMetric, lens: MapLensId): string {
  if (lens === "logistics") {
    if (nb.net_delivery_margin_per_order < -2) return "#e11d48";
    if (nb.net_delivery_margin_per_order < 0) return "#f59e0b";
    return "#059669";
  }
  if (lens === "revenue") {
    return nb.opportunity_tag === "core" ? "#004080" : "#0284c7";
  }
  return TAG_COLOR[nb.opportunity_tag] ?? "#64748b";
}

export function TaubateGeoMap({
  store,
  neighborhoods,
  activeLens,
  selectedId,
  onSelectNeighborhood,
}: TaubateGeoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectNeighborhood);
  onSelectRef.current = onSelectNeighborhood;

  const [tilesBlocked, setTilesBlocked] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [store.lat, store.lng],
      zoom: 12,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    const osmLayer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap",
      }
    );

    let tileErrors = 0;
    osmLayer.on("tileerror", () => {
      tileErrors += 1;
      if (tileErrors >= 3) {
        setTilesBlocked(true);
      }
    });

    osmLayer.addTo(map);

    // Anéis de 3 km e 5 km ao redor da loja
    L.circle([store.lat, store.lng], {
      radius: 3000,
      color: "#64748b",
      weight: 1.2,
      dashArray: "4 4",
      fill: true,
      fillColor: "#004080",
      fillOpacity: 0.03,
      interactive: false,
    }).addTo(map);

    L.circle([store.lat, store.lng], {
      radius: 5000,
      color: "#94a3b8",
      weight: 1.2,
      dashArray: "4 4",
      fill: false,
      interactive: false,
    }).addTo(map);

    // Pino da loja
    const storeIcon = L.divIcon({
      className: "",
      html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:#004080;color:#ffffff;font-weight:800;font-size:10px;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);">LU</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    L.marker([store.lat, store.lng], { icon: storeIcon, interactive: false })
      .addTo(map)
      .bindTooltip(store.name, { direction: "top" });

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [store.lat, store.lng, store.name]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;

    group.clearLayers();
    const maxRev = Math.max(...neighborhoods.map((n) => n.gross_revenue), 1);

    neighborhoods.forEach((nb) => {
      const isSelected = nb.id === selectedId;
      const color = getCircleColor(nb, activeLens);
      const radius = getCircleRadius(nb, activeLens, maxRev);

      const marker = L.circleMarker([nb.lat, nb.lng], {
        radius: isSelected ? radius + 3 : radius,
        color: isSelected ? "#0f172a" : "#ffffff",
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.92 : 0.75,
      });

      marker.bindTooltip(nb.name, { direction: "top", offset: [0, -6] });
      marker.on("click", () => onSelectRef.current(nb.id));
      marker.addTo(group);
    });
  }, [neighborhoods, activeLens, selectedId]);

  return (
    <div
      className={`relative z-0 h-64 w-full overflow-hidden rounded-2xl border border-slate-200/90 sm:h-80 ${
        tilesBlocked ? "bg-slate-100" : ""
      }`}
    >
      <div
        ref={containerRef}
        className={`h-full w-full ${tilesBlocked ? "opacity-40" : ""}`}
      />
      {tilesBlocked && (
        <div className="pointer-events-none absolute top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs">
          Mapa esquemático • anéis de 3 km e 5 km
        </div>
      )}
    </div>
  );
}