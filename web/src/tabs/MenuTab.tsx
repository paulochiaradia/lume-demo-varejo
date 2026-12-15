import { useState } from "react";
import { ArrowRight, MessageCircle, Sparkles } from "lucide-react";
import { MenuBcgChart } from "../components/charts/MenuBcgChart";
import type { MenuQuadrant, MenuSection } from "../types/dashboard";
import { formatBRL, formatPct } from "../utils/format";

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
    subtitle: "Alto giro + Alta margem",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    ring: "ring-emerald-600 border-emerald-300",
  },
  puzzle: {
    label: "Quebra-Cabeças",
    subtitle: "Baixo giro + Alta margem",
    badge: "bg-blue-50 text-lume-navy border-blue-200",
    ring: "ring-lume-navy border-blue-300",
  },
  plowhorse: {
    label: "Cavalos de Batalha",
    subtitle: "Alto giro + Margem menor",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    ring: "ring-amber-500 border-amber-300",
  },
  dog: {
    label: "Abacaxis",
    subtitle: "Baixo giro + Margem menor",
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

  const totalCrossSellMonthly = menu.cross_sell_rules
    .slice(0, 4)
    .reduce((acc, r) => acc + r.incremental_monthly_revenue_brl, 0);

  return (
    <div className="space-y-6">
      {/* RESUMO DOS 4 QUADRANTES (FILTRO CLICÁVEL) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {QUADRANTS.map((q) => {
          const cfg = QUADRANT_CONFIG[q];
          const qItems = menu.items.filter((i) => i.quadrant === q);
          const qProfit = qItems.reduce((sum, i) => sum + i.total_profit, 0);
          const isSelected = selectedQuadrant === q;

          return (
            <button
              key={q}
              type="button"
              onClick={() =>
                setSelectedQuadrant(isSelected ? "all" : q)
              }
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
                {formatBRL(qProfit)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {cfg.subtitle}
              </p>
            </button>
          );
        })}
      </section>

      {/* MATRIZ BCG */}
      <MenuBcgChart
        items={menu.items}
        avgUnitsThreshold={menu.avg_units_threshold}
        avgMarginThreshold={menu.avg_margin_pct_threshold}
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
              Combinações naturais descobertas nos pedidos que perdem tração no
              canal próprio por falta de sugestão ativa.
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-right border border-slate-200">
            <span className="block text-[11px] text-slate-500">
              Receita adicional (Top 4 regras)
            </span>
            <span className="text-base font-bold text-lume-emerald">
              +{formatBRL(totalCrossSellMonthly)}/mês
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
                  <ArrowRight className="h-3.5 w-3.5 text-lume-navy shrink-0" />
                  <span className="text-lume-navy">{rule.consequent_name}</span>
                </div>
                <span className="rounded-full bg-lume-navy px-2 py-0.5 text-[11px] font-semibold text-white">
                  Lift {rule.lift.toFixed(2).replace(".", ",")}x
                </span>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <div className="mb-1 flex justify-between text-slate-600">
                    <span>Conversão Geral</span>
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
                      Conversão no WhatsApp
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
                <span className="text-slate-600 line-clamp-2 pr-2">
                  {rule.suggested_action}
                </span>
                <span className="shrink-0 font-bold text-lume-emerald">
                  +{formatBRL(rule.incremental_monthly_revenue_brl)}/mês
                </span>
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
          <table className="w-full min-w-[740px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Item</th>
                <th className="px-3 py-2.5">Quadrante</th>
                <th className="px-3 py-2.5 text-right">Qtd (90d)</th>
                <th className="px-3 py-2.5 text-right">CMV</th>
                <th className="px-3 py-2.5 text-right">Margem Média</th>
                <th className="px-3 py-2.5 text-right">Margem iFood</th>
                <th className="px-3 py-2.5 text-right">Lucro/min</th>
                <th className="py-2.5 pl-3 text-right">Lucro Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const qCfg = QUADRANT_CONFIG[item.quadrant];
                const lowIfoodMargin = item.ifood_margin_pct < 28;
                return (
                  <tr key={item.item_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <span className="font-semibold text-slate-900">
                        {item.name}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {item.category} • Preparo: {item.prep_time_min} min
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
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatBRL(item.cmv)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-900">
                      {formatPct(item.margin_pct)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          lowIfoodMargin
                            ? "text-rose-600"
                            : "text-slate-700"
                        }`}
                      >
                        {formatPct(item.ifood_margin_pct)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-lume-navy">
                      {formatBRL(item.profit_per_prep_min)}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-lume-emerald">
                      {formatBRL(item.total_profit)}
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