import { useState } from "react";
import {
  AlertTriangle,
  Compass,
  MapPin,
  Navigation,
  Truck,
} from "lucide-react";
import { TaubateGeoMap } from "../components/maps/TaubateGeoMap";
import type {
  GeomarketingSection,
  MapLensId,
  NeighborhoodGeoMetric,
  OpportunityTag,
} from "../types/dashboard";
import { formatBRL, formatMin, formatNum, formatPct } from "../utils/format";

interface GeomarketingTabProps {
  geomarketing: GeomarketingSection;
}

const TAG_META: Record<
  OpportunityTag,
  { label: string; badgeClass: string }
> = {
  blue_ocean: {
    label: "Oceano Azul",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  logistics_alert: {
    label: "Alerta Logístico",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  core: {
    label: "Base Consolidada",
    badgeClass: "bg-blue-50 text-lume-navy border-blue-200",
  },
  standard: {
    label: "Equilibrado",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function GeomarketingTab({ geomarketing }: GeomarketingTabProps) {
  const { store, lenses, neighborhoods } = geomarketing;

  const topBlueOcean = [...neighborhoods].sort(
    (a, b) => b.blue_ocean_score - a.blue_ocean_score
  )[0];

  const worstLogistics = [...neighborhoods].sort(
    (a, b) => a.net_delivery_margin_per_order - b.net_delivery_margin_per_order
  )[0];

  const [activeLens, setActiveLens] = useState<MapLensId>("blue_ocean");
  const [selectedId, setSelectedId] = useState<string>(
    topBlueOcean?.id ?? neighborhoods[0]?.id ?? ""
  );

  const selectedNb: NeighborhoodGeoMetric | undefined =
    neighborhoods.find((n) => n.id === selectedId) ?? neighborhoods[0];

  const activeLensMeta =
    lenses.find((l) => l.id === activeLens) ?? lenses[0];

  const totalFreightDeficit90d = neighborhoods.reduce((sum, nb) => {
    if (nb.net_delivery_margin_per_order < 0) {
      return sum + Math.abs(nb.net_delivery_margin_per_order) * nb.orders;
    }
    return sum;
  }, 0);

  const maxDistanceKm = Math.max(...neighborhoods.map((n) => n.distance_km), 0);

  const sortedTable = [...neighborhoods].sort((a, b) => {
    if (activeLens === "revenue") return b.gross_revenue - a.gross_revenue;
    if (activeLens === "blue_ocean")
      return b.blue_ocean_score - a.blue_ocean_score;
    return b.avg_delivery_min - a.avg_delivery_min;
  });

  return (
    <div className="space-y-6">
      {/* KPIS GEOGRÁFICOS */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-lume-navy" />
            Cobertura em {store.city}
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {neighborhoods.length} bairros
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Raio máximo atendido:{" "}
            <strong>{formatNum(maxDistanceKm, 1)} km</strong>
          </p>
        </article>

        {topBlueOcean && (
          <article className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
              <Compass className="h-3.5 w-3.5" />
              1º Oceano Azul Ajustado
            </div>
            <p className="mt-2 truncate text-lg font-bold text-emerald-900 sm:text-xl">
              {topBlueOcean.name}
            </p>
            <p className="mt-1 text-[11px] text-emerald-700">
              Score{" "}
              <strong>{formatNum(topBlueOcean.blue_ocean_score, 1)}</strong> •
              Frete{" "}
              <strong>
                {topBlueOcean.net_delivery_margin_per_order >= 0 ? "+" : ""}
                {formatBRL(topBlueOcean.net_delivery_margin_per_order)}/ped.
              </strong>
            </p>
          </article>
        )}

        {worstLogistics && (
          <article className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Pior Eficiência Logística
            </div>
            <p className="mt-2 truncate text-lg font-bold text-rose-800 sm:text-xl">
              {worstLogistics.name}
            </p>
            <p className="mt-1 text-[11px] text-rose-700">
              <strong>{formatNum(worstLogistics.avg_delivery_min, 0)} min</strong>{" "}
              • Frete:{" "}
              <strong>
                {formatBRL(worstLogistics.net_delivery_margin_per_order)}/ped.
              </strong>
            </p>
          </article>
        )}

        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Truck className="h-3.5 w-3.5 text-amber-600" />
            Subsídio de Frete (90d)
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatBRL(totalFreightDeficit90d)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Déficit entre custo de entregador e taxa cobrada em zonas críticas
          </p>
        </article>
      </section>

      {/* SELETOR DE LENTES + MAPA + INSPECTOR */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
              Mapa de Inteligência Territorial ({store.city}/{store.state})
            </h3>
            {activeLensMeta && (
              <p className="mt-0.5 text-xs text-slate-500">
                {activeLensMeta.description}
              </p>
            )}
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
            {lenses.map((lens) => (
              <button
                key={lens.id}
                type="button"
                onClick={() => setActiveLens(lens.id)}
                className={`rounded-md px-3 py-1.5 transition ${
                  activeLens === lens.id
                    ? "bg-lume-navy text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lens.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TaubateGeoMap
              store={store}
              neighborhoods={neighborhoods}
              activeLens={activeLens}
              selectedId={selectedNb?.id ?? null}
              onSelectNeighborhood={setSelectedId}
            />
          </div>

          {selectedNb && (
            <aside className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TAG_META[selectedNb.opportunity_tag].badgeClass}`}
                  >
                    {TAG_META[selectedNb.opportunity_tag].label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <Navigation className="h-3 w-3" />
                    {formatNum(selectedNb.distance_km, 1)} km • Renda{" "}
                    {selectedNb.income_tier}
                  </span>
                </div>

                <h4 className="mt-2 text-lg font-bold text-slate-900">
                  {selectedNb.name}
                </h4>

                <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <span className="text-slate-500">Faturamento (90d)</span>
                    <strong className="mt-0.5 block text-sm text-slate-900">
                      {formatBRL(selectedNb.gross_revenue)}
                    </strong>
                    <span className="text-[11px] text-slate-400">
                      {selectedNb.orders} pedidos
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <span className="text-slate-500">Contribuição</span>
                    <strong className="mt-0.5 block text-sm text-lume-emerald">
                      {formatBRL(selectedNb.contribution_margin)}
                    </strong>
                    <span className="text-[11px] text-slate-400">
                      Ticket: {formatBRL(selectedNb.avg_ticket)}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <span className="text-slate-500">Tempo de Entrega</span>
                    <strong
                      className={`mt-0.5 block text-sm ${
                        selectedNb.avg_delivery_min >= 37
                          ? "text-rose-700"
                          : "text-slate-900"
                      }`}
                    >
                      {formatMin(selectedNb.avg_delivery_min)}
                    </strong>
                    <span className="text-[11px] text-slate-400">
                      Cancel.: {formatPct(selectedNb.cancel_rate_pct)}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <span className="text-slate-500">Saldo do Frete</span>
                    <strong
                      className={`mt-0.5 block text-sm ${
                        selectedNb.net_delivery_margin_per_order < 0
                          ? "text-rose-700"
                          : "text-lume-emerald"
                      }`}
                    >
                      {selectedNb.net_delivery_margin_per_order >= 0 ? "+" : ""}
                      {formatBRL(selectedNb.net_delivery_margin_per_order)}
                    </strong>
                    <span className="text-[11px] text-slate-400">
                      Taxa {formatBRL(selectedNb.delivery_fee_charged)} vs.{" "}
                      {formatBRL(selectedNb.avg_courier_cost)}
                    </span>
                  </div>
                </div>

                {/* SCORE AJUSTADO vs BRUTO */}
                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Score Oceano Azul (ajustado)</span>
                    <strong className="text-emerald-700">
                      {formatNum(selectedNb.blue_ocean_score, 1)}
                    </strong>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{
                        width: `${Math.min(100, selectedNb.blue_ocean_score)}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                    <span>
                      Bruto: {formatNum(selectedNb.raw_blue_ocean_score, 1)}
                    </span>
                    <span>
                      Fator logístico:{" "}
                      <strong>
                        {formatPct(selectedNb.logistics_penalty_factor * 100, 0)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700">
                <span className="font-semibold text-lume-navy">
                  Plano de ação para o bairro:{" "}
                </span>
                {selectedNb.recommended_action}
              </div>
            </aside>
          )}
        </div>
      </section>

      {/* TABELA COMPARATIVA DOS BAIRROS */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Ranking de Bairros (ordenado por {activeLensMeta?.label})
          </h3>
          <span className="text-xs text-slate-500">
            Clique em uma linha para destacar no mapa
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Bairro</th>
                <th className="px-3 py-2.5">Classificação</th>
                <th className="px-3 py-2.5 text-right">Distância</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Faturamento</th>
                <th className="px-3 py-2.5 text-right">Entrega</th>
                <th className="px-3 py-2.5 text-right">Saldo Frete</th>
                <th className="py-2.5 pl-3 text-right">Score Ajustado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTable.map((nb) => {
                const isSelected = nb.id === selectedNb?.id;
                const tag = TAG_META[nb.opportunity_tag];
                return (
                  <tr
                    key={nb.id}
                    onClick={() => setSelectedId(nb.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-slate-900">
                        {nb.name}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Renda {nb.income_tier} • Penetração{" "}
                        {formatPct(nb.current_penetration * 100, 0)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${tag.badgeClass}`}
                      >
                        {tag.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatNum(nb.distance_km, 1)} km
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {nb.orders.toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-900">
                      {formatBRL(nb.gross_revenue)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={
                          nb.avg_delivery_min >= 37
                            ? "font-semibold text-rose-700"
                            : "text-slate-700"
                        }
                      >
                        {formatMin(nb.avg_delivery_min)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          nb.net_delivery_margin_per_order < 0
                            ? "text-rose-700"
                            : "text-lume-emerald"
                        }`}
                      >
                        {nb.net_delivery_margin_per_order >= 0 ? "+" : ""}
                        {formatBRL(nb.net_delivery_margin_per_order)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-lume-navy">
                      {formatNum(nb.blue_ocean_score, 1)}
                      <span className="block text-[10px] font-normal text-slate-400">
                        bruto: {formatNum(nb.raw_blue_ocean_score, 1)}
                      </span>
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