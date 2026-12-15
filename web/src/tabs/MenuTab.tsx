import { useState } from "react";
import { AlertTriangle, ArrowRight, MessageCircle, Sparkles } from "lucide-react";
import { MenuBcgChart } from "../components/charts/MenuBcgChart";
import type { MenuQuadrant, MenuSection } from "../types/dashboard";
import { formatBRL, formatLift, formatPct } from "../utils/format";

interface MenuTabProps {
  menu: MenuSection;
}

const QUADRANT_CONFIG: Record<
  MenuQuadrant,
  {
    label: string;
    subtitle: string;
    badge: string;
    ring: string;
  }
> = {
  star: {
    label: "Estrelas",
    subtitle: "Alta relevância + Alta contribuição",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    ring: "ring-emerald-600 border-emerald-300",
  },
  puzzle: {
    label: "Quebra-Cabeças",
    subtitle: "Alta contribuição + Baixo giro (p/ campanha)",
    badge: "bg-blue-50 text-lume-navy border-blue-200",
    ring: "ring-lume-navy border-blue-300",
  },
  plowhorse: {
    label: "Cavalos de Batalha",
    subtitle: "Alto giro + Margem unitária menor",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    ring: "ring-amber-500 border-amber-300",
  },
  dog: {
    label: "Abacaxis",
    subtitle: "Baixo giro + Menor contribuição",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    ring: "ring-rose-500 border-rose-300",
  },
};

const QUADRANTS: MenuQuadrant[] = ["star", "puzzle", "plowhorse", "dog"];

export function MenuTab({ menu }: MenuTabProps) {
  const [selectedQuadrant, setSelectedQuadrant] = useState<
    MenuQuadrant | "all"
  >("all");

  const filteredItems =
    selectedQuadrant === "all"
      ? menu.items
      : menu.items.filter((i) => i.quadrant === selectedQuadrant);

  return (
    <div className="space-y-6">
      {/* RESUMO DOS 4 QUADRANTES */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {QUADRANTS.map((q) => {
          const cfg = QUADRANT_CONFIG[q];
          const qItems = menu.items.filter((i) => i.quadrant === q);
          const qContrib = qItems.reduce(
            (sum, i) => sum + i.total_contribution,
            0
          );
          const isSelected = selectedQuadrant === q;

          return (
            <button
              key={q}
              type="button"
              onClick={() => setSelectedQuadrant(isSelected ? "all" : q)}
              className={`rounded-xl border bg-white p-4 text-left shadow-2xs transition ${
                isSelected
                  ? `ring-2 ${cfg.ring}`
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${cfg.badge}`}
                >
                  {cfg.label}
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {qItems.length} itens
                </span>
              </div>
              <p className="mt-2 text-lg font-bold text-slate-900">
                {formatBRL(qContrib)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {cfg.subtitle}
              </p>
            </button>
          );
        })}
      </section>

      {/* MATRIZ DE CARDÁPIO */}
      <MenuBcgChart
        items={menu.items}
        avgUnitsThreshold={menu.avg_units_threshold}
        avgUnitMarginThreshold={menu.avg_unit_margin_brl_threshold}
      />

      {/* CROSS-SELL MINERADO POR FP-GROWTH */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" />
              Market Basket Analysis (FP-Growth)
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-lume-graphite uppercase tracking-wide">
              Afinidade de Cesta e Gap de Oferta no WhatsApp
            </h3>
            <p className="text-xs text-slate-500">
              Ordenado por impacto mensal estimado; soma exata das{" "}
              {menu.cross_sell_rules.length} regras listadas abaixo.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-right">
            <span className="block text-[11px] text-slate-500">
              Soma das {menu.cross_sell_rules.length} regras (receita /
              contribuição)
            </span>
            <span className="text-sm font-bold text-lume-navy">
              +{formatBRL(menu.cross_sell_total_monthly_revenue_brl)}/mês
            </span>
            <span className="mx-1.5 text-slate-300">•</span>
            <span className="text-sm font-bold text-lume-emerald">
              +{formatBRL(menu.cross_sell_total_monthly_contribution_brl)}/mês
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {menu.cross_sell_rules.map((rule) => (
            <article
              key={`${rule.antecedent_id}-${rule.consequent_id}`}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <span>{rule.antecedent_name}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-lume-navy" />
                  <span className="text-lume-navy">{rule.consequent_name}</span>
                </div>
                <span className="rounded-full bg-lume-navy px-2 py-0.5 text-[11px] font-semibold text-white">
                  Lift {formatLift(rule.lift)}
                </span>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <div className="mb-1 flex justify-between text-slate-600">
                    <span>Adesão Geral</span>
                    <strong className="text-slate-900">
                      {formatPct(rule.overall_attachment_pct)}
                    </strong>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-lume-navy"
                      style={{
                        width: `${Math.min(100, rule.overall_attachment_pct)}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3 w-3 text-amber-600" />
                      Adesão no WhatsApp
                    </span>
                    <strong className="text-amber-700">
                      {formatPct(rule.whatsapp_attachment_pct)}
                    </strong>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{
                        width: `${Math.min(100, rule.whatsapp_attachment_pct)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs">
                <span className="pr-2 text-slate-600 line-clamp-2">
                  {rule.suggested_action}
                </span>
                <div className="shrink-0 text-right">
                  <span className="block font-bold text-lume-navy">
                    +{formatBRL(rule.incremental_monthly_revenue_brl)}/mês
                  </span>
                  <span className="text-[11px] font-medium text-lume-emerald">
                    +{formatBRL(rule.incremental_monthly_contribution_brl)}{" "}
                    contrib.
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* TABELA DETALHADA DO CARDÁPIO */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Rentabilidade por Item e Eficiência de Chapa
          </h3>
          {selectedQuadrant !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedQuadrant("all")}
              className="text-xs font-semibold text-lume-navy hover:underline"
            >
              Limpar filtro ({QUADRANT_CONFIG[selectedQuadrant].label})
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Item & Diagnóstico</th>
                <th className="px-3 py-2.5">Quadrante</th>
                <th className="px-3 py-2.5 text-right">Qtd (90d)</th>
                <th className="px-3 py-2.5 text-right">Margem/un</th>
                <th className="px-3 py-2.5 text-right">Margem %</th>
                <th className="px-3 py-2.5 text-right">Margem iFood</th>
                <th className="px-3 py-2.5 text-right">Contrib./min</th>
                <th className="py-2.5 pl-3 text-right">Contrib. Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const qCfg = QUADRANT_CONFIG[item.quadrant];
                const lowIfoodMargin = item.ifood_margin_pct < 28;
                return (
                  <tr key={item.item_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">
                          {item.name}
                        </span>
                        {item.operational_tag && (
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              item.is_prep_bottleneck
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-blue-50 text-lume-navy border border-blue-200"
                            }`}
                          >
                            {item.is_prep_bottleneck && (
                              <AlertTriangle className="h-2.5 w-2.5" />
                            )}
                            {item.operational_tag}
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block text-[11px] text-slate-500">
                        {item.category} • Preparo: {item.prep_time_min} min •{" "}
                        {item.recommendation}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${qCfg.badge}`}
                      >
                        {qCfg.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {item.units_sold.toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">
                      {formatBRL(item.unit_contribution_margin)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {formatPct(item.margin_pct)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          lowIfoodMargin ? "text-rose-600" : "text-slate-700"
                        }`}
                      >
                        {formatPct(item.ifood_margin_pct)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-lume-navy">
                      {formatBRL(item.contribution_per_prep_min)}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-lume-emerald">
                      {formatBRL(item.total_contribution)}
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