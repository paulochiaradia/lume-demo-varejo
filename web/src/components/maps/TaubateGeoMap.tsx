import { useEffect, useRef } from "react";
import L from "leaflet";
import type {
  MapLensId,
  NeighborhoodGeoMetric,
  StoreGeoPoint,
} from "../../types/dashboard";
import { formatBRL, formatPct } from "../../utils/format";

interface TaubateGeoMapProps {
  store: StoreGeoPoint;
  neighborhoods: NeighborhoodGeoMetric[];
  activeLens: MapLensId;
  selectedId: string | null;
  onSelectNeighborhood: (id: string) => void;
}

function getLensMetricValue(
  nb: NeighborhoodGeoMetric,
  lens: MapLensId
): number {
  switch (lens) {
    case "revenue":
      return nb.gross_revenue;
    case "blue_ocean":
      return nb.blue_ocean_score;
    case "logistics":
      return nb.avg_delivery_min;
  }
}

function getLensColor(nb: NeighborhoodGeoMetric, lens: MapLensId): string {
  if (lens === "revenue") {
    if (nb.opportunity_tag === "core") return "#004080";
    if (nb.gross_revenue >= 45_000) return "#1d4ed8";
    return "#64748b";
  }

  if (lens === "blue_ocean") {
    if (nb.opportunity_tag === "blue_ocean") return "#059669";
    if (nb.opportunity_tag === "core") return "#004080";
    return "#94a3b8";
  }

  // logistics
  if (nb.avg_delivery_min >= 40 || nb.net_delivery_margin_per_order < -2) {
    return "#e11d48";
  }
  if (nb.avg_delivery_min >= 30 || nb.net_delivery_margin_per_order < 0) {
    return "#d97706";
  }
  return "#059669";
}

function buildTooltipHtml(
  nb: NeighborhoodGeoMetric,
  lens: MapLensId
): string {
  const headline =
    lens === "revenue"
      ? `Faturamento: <strong>${formatBRL(nb.gross_revenue)}</strong> (${nb.orders} ped.)`
      : lens === "blue_ocean"
        ? `Score Oceano Azul: <strong>${nb.blue_ocean_score.toFixed(1).replace(".", ",")}</strong> • Penetração: <strong>${formatPct(nb.current_penetration * 100, 0)}</strong>`
        : `Entrega: <strong>${nb.avg_delivery_min.toFixed(0)} min</strong> • Frete líq.: <strong>${formatBRL(nb.net_delivery_margin_per_order)}/ped.</strong>`;

  return `
    <div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.35">
      <div style="font-weight:700;color:#0f172a;margin-bottom:2px">${nb.name}</div>
      <div style="color:#334155">${headline}</div>
      <div style="color:#64748b;font-size:11px;margin-top:2px">Clique para ver o plano de ação</div>
    </div>
  `;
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
  const dynamicLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectNeighborhood);
  onSelectRef.current = onSelectNeighborhood;

  // Inicializa o mapa, tiles, anéis de raio e pino da loja uma única vez
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [store.lat, store.lng],
      zoom: 13,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        subdomains: "abcd",
        maxZoom: 18,
      }
    ).addTo(map);

    // Anéis de referência logística (3 km e 5 km)
    [
      { meters: 3000, label: "3 km" },
      { meters: 5000, label: "5 km" },
    ].forEach((ring) => {
      L.circle([store.lat, store.lng], {
        radius: ring.meters,
        color: "#94a3b8",
        weight: 1,
        dashArray: "4 6",
        fill: false,
        interactive: false,
      }).addTo(map);
    });

    // Pino fixo da loja
    const storeIcon = L.divIcon({
      className: "",
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#004080;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:700;font-size:10px;font-family:Inter,sans-serif;">LU</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([store.lat, store.lng], { icon: storeIcon, zIndexOffset: 500 })
      .bindTooltip(
        `<strong>${store.name}</strong><br/><span style="color:#64748b">Base de expedição</span>`,
        { direction: "top", offset: [0, -14] }
      )
      .addTo(map);

    const dynamicLayer = L.layerGroup().addTo(map);

    // Ajusta enquadramento inicial para cobrir todos os bairros + loja
    const bounds = L.latLngBounds([[store.lat, store.lng]]);
    neighborhoods.forEach((nb) => bounds.extend([nb.lat, nb.lng]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }

    mapRef.current = map;
    dynamicLayerRef.current = dynamicLayer;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      dynamicLayerRef.current = null;
    };
  }, [store, neighborhoods]);

  // Redesenha os círculos sempre que a lente ou o bairro selecionado mudar
  useEffect(() => {
    const layer = dynamicLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    const values = neighborhoods.map((nb) => getLensMetricValue(nb, activeLens));
    const minVal = Math.min(...values, 0);
    const maxVal = Math.max(...values, 1);
    const range = Math.max(maxVal - minVal, 1);

    neighborhoods.forEach((nb) => {
      const val = getLensMetricValue(nb, activeLens);
      const norm = (val - minVal) / range;
      const radius = Math.round(11 + norm * 16);
      const fillColor = getLensColor(nb, activeLens);
      const isSelected = nb.id === selectedId;

      const marker = L.circleMarker([nb.lat, nb.lng], {
        radius: isSelected ? radius + 3 : radius,
        fillColor,
        color: isSelected ? "#0f172a" : "#ffffff",
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: isSelected ? 0.92 : 0.72,
      });

      marker.bindTooltip(buildTooltipHtml(nb, activeLens), {
        direction: "top",
        offset: [0, -8],
      });

      marker.on("click", () => {
        onSelectRef.current(nb.id);
      });

      marker.addTo(layer);
    });
  }, [neighborhoods, activeLens, selectedId]);

  return (
    <div className="relative z-0 isolate overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="h-[380px] w-full sm:h-[440px]" />

      {/* LEGENDA COMPACTA SOBRE O MAPA */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-lume-navy" />
          Loja / Core
        </span>
        {activeLens === "blue_ocean" && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Oceano Azul
          </span>
        )}
        {activeLens === "logistics" && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              SLA Saudável
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Atenção
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              Crítico / Déficit
            </span>
          </>
        )}
        <span className="text-slate-400">Anéis: 3 km e 5 km</span>
      </div>
    </div>
  );
}