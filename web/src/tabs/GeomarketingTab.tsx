import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Navigation,
  Truck,
} from "lucide-react";
import { TaubateGeoMap } from "../components/maps/TaubateGeoMap";
import type {
  GeomarketingSection,
  MapLensId,
  NeighborhoodGeoMetric,
} from "../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "../utils/format";

interface GeomarketingTabProps {
  geomarketing: GeomarketingSection;
}

const TAG_META: Record<string, { label: string; badgeClass: string }> = {
  blue_ocean: {
    label: "Alta oportunidade",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  balanced: {
    label: "Equilibrado",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  core: {
    label: "Base principal",
    badgeClass: "bg-blue-50 text-lume-navy border-blue-200",
  },
  logistics_alert: {
    label: "Frete no vermelho",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

const LENS_LABEL_OVERRIDE: Record<string, string> = {
  blue_ocean: "Alta oportunidade",
  revenue: "Receita atual",
  logistics: "Tempo e frete",
};

function formatTagLabel(tag: string): string {
  if (TAG_META[tag]) return TAG_META[tag].label;
  if (tag.toLowerCase() === "standard") return "Equilibrado";
  return tag.replaceAll("_", " ");
}

export function GeomarketingTab({ geomarketing }: GeomarketingTabProps) {
  const { store, lenses, neighborhoods } = geomarketing;

  const defaultLens: MapLensId =
    lenses.find((l) => l.id === "blue_ocean")?.id ??
    lenses[0]?.id ??
    "blue_ocean";

  const sortedNeighborhoods = useMemo(
    () =>
      [...neighborhoods].sort(
        (a, b) => b.blue_ocean_score - a.blue_ocean_score
      ),
    [neighborhoods]
  );

  const [activeLens, setActiveLens] = useState<MapLensId>(defaultLens);
  const [selectedId, setSelectedId] = useState<string>(
    sortedNeighborhoods[0]?.id ?? ""
  );
  const [showAllMobile, setShowAllMobile] = useState(false);
  const [showBasisNote, setShowBasisNote] = useState(false);

  const selectedNb: NeighborhoodGeoMetric | undefined =
    sortedNeighborhoods.find((n) => n.id === selectedId) ??
    sortedNeighborhoods[0];

  const topOpportunity = sortedNeighborhoods[0];
  const worstLogistics = useMemo(
    () =>
      [...neighborhoods].sort(
        (a, b) =>
          a.net_delivery_margin_per_order - b.net_delivery_margin_per_order
      )[0],
    [neighborhoods]
  );

  const maxDistanceKm = useMemo(
    () => Math.max(...neighborhoods.map((n) => n.distance_km), 0),
    [neighborhoods]
  );

  const totalFreightLoss90d = useMemo(
    () =>
      neighborhoods.reduce(
        (sum, n) =>
          sum +
          (n.net_delivery_margin_per_order < 0
            ? Math.abs(n.net_delivery_margin_per_order) * n.orders
            : 0),
        0
      ),
    [neighborhoods]
  );

  const mobileVisibleList = showAllMobile
    ? sortedNeighborhoods
    : sortedNeighborhoods.slice(0, 4);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO TERRITORIAL */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
            <MapPin className="h-3.5 w-3.5" />
            Bairros & Entrega • {store.city}/{store.state}
          </span>
          <button
            type="button"
            onClick={() => setShowBasisNote((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-blue-100 transition hover:bg-white/20"
          >
            <Info className="h-3 w-3" />
            Base
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-4">
          <div>
            <span className="text-[11px] text-blue-200">
              1º bairro para crescer
            </span>
            <p className="mt-0.5 text-lg leading-tight font-extrabold tracking-tight text-emerald-300 sm:text-2xl">
              {topOpportunity?.name ?? "—"}
            </p>
            {topOpportunity && (
              <span className="mt-1 inline-block rounded-md bg-emerald-400/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                Potencial {formatNum(topOpportunity.blue_ocean_score, 1)} •
                frete +{formatBRL(topOpportunity.net_delivery_margin_per_order)}
              </span>
            )}
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="text-[11px] text-blue-200">
              Prejuízo com frete (90d)
            </span>
            <p className="mt-0.5 text-xl font-extrabold tracking-tight text-rose-300 sm:text-2xl">
              {formatBRLCompact(totalFreightLoss90d)}
            </p>
            {worstLogistics && (
              <span className="mt-1 inline-block rounded-md bg-rose-500/30 px-1.5 py-0.5 text-[11px] font-semibold text-rose-100">
                Maior perda: {worstLogistics.name}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2 text-xs text-blue-100">
          <span>
            Atendemos{" "}
            <strong className="text-white">{neighborhoods.length} bairros</strong>{" "}
            (até {formatNum(maxDistanceKm, 1)} km)
          </span>
          {worstLogistics && (
            <span className="text-[11px] text-rose-200">
              {worstLogistics.name}: {formatMin(worstLogistics.avg_delivery_min)}{" "}
              • {formatBRL(worstLogistics.net_delivery_margin_per_order)}/ped.
            </span>
          )}
        </div>

        {showBasisNote && (
          <div className="mt-3 rounded-2xl bg-black/20 p-3 text-xs leading-relaxed text-blue-100">
            O <strong>Potencial</strong> (0 a 100) combina bairros com renda e
            espaço para crescer sem perder dinheiro na entrega — descontando o
            custo do motoboy e a demora da rota.
          </div>
        )}
      </section>

      {/* 2. MAPA INTERATIVO + LENTES + DETALHE DO BAIRRO */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-slate-900">
            Mapa de bairros ({store.city}/{store.state})
          </h3>
          <p className="text-xs text-slate-500">
            Escolha o foco no topo e toque em qualquer círculo para ver o plano
            do bairro.
          </p>
        </div>

        {/* LENTES DO MAPA */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 text-[11px] font-semibold">
          {lenses.map((lens) => (
            <button
              key={lens.id}
              type="button"
              onClick={() => setActiveLens(lens.id)}
              className={`rounded-lg px-2 py-1.5 text-center leading-tight transition ${
                activeLens === lens.id
                  ? "bg-lume-navy text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {LENS_LABEL_OVERRIDE[lens.id] ?? lens.label}
            </button>
          ))}
        </div>

        <TaubateGeoMap
          store={store}
          neighborhoods={sortedNeighborhoods}
          activeLens={activeLens}
          selectedId={selectedId}
          onSelectNeighborhood={setSelectedId}
        />

        {/* LEGENDA COMPACTA DO MAPA */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Alta oportunidade
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-lume-navy" />
              Base / Loja
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              Frete no vermelho
            </span>
          </div>
          <span>Círculos: 3 km e 5 km</span>
        </div>

        {/* DETALHE DO BAIRRO SELECIONADO */}
        {selectedNb && (
          <div className="mt-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      TAG_META[selectedNb.opportunity_tag]?.badgeClass ??
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {formatTagLabel(selectedNb.opportunity_tag)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <Navigation className="h-3 w-3" />
                    {formatNum(selectedNb.distance_km, 1)} km • Renda{" "}
                    {selectedNb.income_tier}
                  </span>
                </div>
                <h4 className="mt-1 text-base font-bold text-slate-900">
                  {selectedNb.name}
                </h4>
              </div>

              <span className="rounded-xl bg-white px-2.5 py-1 text-xs font-extrabold text-lume-navy shadow-2xs">
                Potencial {formatNum(selectedNb.blue_ocean_score, 1)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <span className="block text-[10px] text-slate-500">
                  Faturamento (90d)
                </span>
                <strong className="mt-0.5 block text-sm text-slate-900">
                  {formatBRLCompact(selectedNb.gross_revenue)}
                </strong>
                <span className="text-[10px] text-slate-400">
                  {selectedNb.orders} pedidos •{" "}
                  {formatPct(selectedNb.current_penetration * 100, 0)} já pedem
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <span className="block text-[10px] text-slate-500">
                  Margem (90d)
                </span>
                <strong className="mt-0.5 block text-sm text-emerald-700">
                  {formatBRLCompact(selectedNb.contribution_margin)}
                </strong>
                <span className="text-[10px] text-slate-400">
                  Ticket {formatBRL(selectedNb.avg_ticket)}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                  <Clock className="h-2.5 w-2.5" />
                  Entrega média
                </span>
                <strong className="mt-0.5 block text-sm text-slate-900">
                  {formatMin(selectedNb.avg_delivery_min)}
                </strong>
                <span className="text-[10px] text-slate-400">
                  Cancel. {formatPct(selectedNb.cancel_rate_pct)}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                  <Truck className="h-2.5 w-2.5" />
                  Saldo do frete
                </span>
                <strong
                  className={`mt-0.5 block text-sm ${
                    selectedNb.net_delivery_margin_per_order >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {selectedNb.net_delivery_margin_per_order >= 0 ? "+" : ""}
                  {formatBRL(selectedNb.net_delivery_margin_per_order)}
                </strong>
                <span className="text-[10px] text-slate-400">
                  Taxa {formatBRL(selectedNb.delivery_fee_charged)} vs.{" "}
                  {formatBRL(selectedNb.avg_courier_cost)}
                </span>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/70 p-3 text-xs leading-relaxed text-slate-700">
              <strong className="text-lume-navy">O que fazer: </strong>
              {selectedNb.recommended_action}
            </div>
          </div>
        )}
      </section>

      {/* 3. RANKING DE BAIRROS */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-slate-900">
            Bairros por potencial ({sortedNeighborhoods.length})
          </h3>
          <p className="text-xs text-slate-500">
            Toque em um bairro para ver os detalhes no mapa.
          </p>
        </div>

        {/* CARDS NATIVOS NO CELULAR */}
        <div className="space-y-2 md:hidden">
          {mobileVisibleList.map((nb, idx) => {
            const isSelected = nb.id === selectedId;
            const tag = TAG_META[nb.opportunity_tag];
            return (
              <button
                key={nb.id}
                type="button"
                onClick={() => setSelectedId(nb.id)}
                className={`w-full rounded-2xl border p-3 text-left transition ${
                  isSelected
                    ? "border-lume-navy bg-blue-50/50 ring-1 ring-lume-navy"
                    : "border-slate-200/90 bg-slate-50/60 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-bold text-lume-navy shadow-2xs">
                      {idx + 1}º
                    </span>
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold text-slate-900">
                        {nb.name}
                      </h4>
                      <span className="text-[11px] text-slate-500">
                        {formatNum(nb.distance_km, 1)} km • Renda{" "}
                        {nb.income_tier} •{" "}
                        {formatPct(nb.current_penetration * 100, 0)} já pedem
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      tag?.badgeClass ??
                      "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {formatTagLabel(nb.opportunity_tag)}
                  </span>

                  <div className="flex items-center gap-2.5">
                    <span className="text-slate-600">
                      {formatMin(nb.avg_delivery_min)}
                    </span>
                    <span
                      className={`font-bold ${
                        nb.net_delivery_margin_per_order >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {nb.net_delivery_margin_per_order < 0 && (
                        <AlertTriangle className="mr-0.5 inline h-3 w-3" />
                      )}
                      frete{" "}
                      {nb.net_delivery_margin_per_order >= 0 ? "+" : ""}
                      {formatBRL(nb.net_delivery_margin_per_order)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}

          {sortedNeighborhoods.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllMobile((v) => !v)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-lume-navy transition hover:bg-slate-50"
            >
              {showAllMobile
                ? "Mostrar apenas os 4 primeiros"
                : `Ver todos os ${sortedNeighborhoods.length} bairros`}
            </button>
          )}
        </div>

        {/* TABELA LIMPA NO DESKTOP */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Bairro</th>
                <th className="px-3 py-2.5">Situação</th>
                <th className="px-3 py-2.5 text-right">Distância</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Entrega</th>
                <th className="px-3 py-2.5 text-right">Saldo Frete</th>
                <th className="py-2.5 pl-3 text-right">Potencial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedNeighborhoods.map((nb) => {
                const isSelected = nb.id === selectedId;
                const tag = TAG_META[nb.opportunity_tag];
                return (
                  <tr
                    key={nb.id}
                    onClick={() => setSelectedId(nb.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-3 pr-3">
                      <span className="font-bold text-slate-900">
                        {nb.name}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Renda {nb.income_tier} •{" "}
                        {formatPct(nb.current_penetration * 100, 0)} já pedem
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                          tag?.badgeClass ??
                          "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {formatTagLabel(nb.opportunity_tag)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatNum(nb.distance_km, 1)} km
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-700">
                      {nb.orders}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatMin(nb.avg_delivery_min)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-bold ${
                        nb.net_delivery_margin_per_order >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {nb.net_delivery_margin_per_order >= 0 ? "+" : ""}
                      {formatBRL(nb.net_delivery_margin_per_order)}
                    </td>
                    <td className="py-3 pl-3 text-right font-extrabold text-lume-navy">
                      {formatNum(nb.blue_ocean_score, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}