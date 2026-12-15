import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  ChefHat,
  ChevronRight,
  Clock,
  Info,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { MenuMatrixChart } from "../components/charts/MenuMatrixChart";
import { MenuItemDetailSheet } from "../components/menu/MenuItemDetailSheet";
import type {
  MenuItemMetric,
  MenuQuadrant,
  MenuSection,
} from "../types/dashboard";
import {
  filterAndSortMenuItems,
  QUADRANT_META,
  QUADRANT_ORDER,
  summarizeMenu,
  type MenuSortKey,
} from "../utils/menuFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "../utils/format";

interface MenuTabProps {
  menu: MenuSection;
}

const SORT_OPTIONS: Array<{ id: MenuSortKey; label: string }> = [
  { id: "total_contribution", label: "Maior lucro" },
  { id: "units_sold", label: "Mais vendidos" },
  { id: "per_prep_min", label: "Sobra / min" },
];

export function MenuTab({ menu }: MenuTabProps) {
  const [showBasisNote, setShowBasisNote] = useState(false);
  const [selectedQuadrant, setSelectedQuadrant] = useState<
    MenuQuadrant | "all"
  >("all");
  const [sortBy, setSortBy] = useState<MenuSortKey>("total_contribution");
  const [showAllMobile, setShowAllMobile] = useState(false);
  const [activeItem, setActiveItem] = useState<MenuItemMetric | null>(null);

  const summary = useMemo(() => summarizeMenu(menu), [menu]);

  const filteredItems = useMemo(
    () => filterAndSortMenuItems(menu.items, selectedQuadrant, sortBy),
    [menu.items, selectedQuadrant, sortBy]
  );

const mobileVisibleItems = showAllMobile
    ? filteredItems
    : filteredItems.slice(0, 3);

  function handleSelectQuadrant(q: MenuQuadrant | "all") {
    setSelectedQuadrant(q);
    setShowAllMobile(false);
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO DO CARDÁPIO */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
            <ChefHat className="h-3.5 w-3.5" />
            Engenharia de Cardápio • 90 dias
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
              Lucro bruto dos itens (90d)
            </span>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {formatBRLCompact(summary.totalContribution)}
            </p>
            <span className="mt-1 inline-block rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-blue-100">
              {summary.totalUnits.toLocaleString("pt-BR")} un. em{" "}
              {summary.totalItems} itens
            </span>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="text-[11px] text-blue-200">
              Potencial em adicionais / mês
            </span>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-emerald-300 sm:text-3xl">
              +{formatBRLCompact(menu.cross_sell_total_monthly_contribution_brl)}
            </p>
            <span className="mt-1 inline-block rounded-md bg-emerald-400/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-200">
              +{formatBRLCompact(menu.cross_sell_total_monthly_revenue_brl)} em
              receita
            </span>
          </div>
        </div>

        {/* FAIXA DE DESTAQUE */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-blue-100">
            <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>
              Margem média do cardápio:{" "}
              <strong className="text-white">
                {formatPct(summary.weightedMarginPct)}
              </strong>
            </span>
          </span>
          {summary.bottleneckItemsCount > 0 && (
            <span className="rounded-full bg-rose-500/30 px-2 py-0.5 text-[11px] font-semibold text-rose-100">
              {summary.bottleneckItemsCount} itens gargalo no pico
            </span>
          )}
        </div>

        {showBasisNote && (
          <div className="mt-3 rounded-2xl bg-black/20 p-3 text-xs leading-relaxed text-blue-100">
            Cada item é classificado cruzando{" "}
            <strong>volume de saída</strong> (média:{" "}
            {Math.round(menu.avg_units_threshold)} un.) com{" "}
            <strong>sobra por unidade</strong> (média:{" "}
            {formatBRL(menu.avg_unit_margin_brl_threshold)}). Toque em qualquer
            bolha ou produto para ver preço no WhatsApp vs. iFood e tempo de
            chapa.
          </div>
        )}
      </section>

      {/* 2. RESUMO DOS 4 QUADRANTES (GRADE 2x2 CLICÁVEL) */}
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {summary.quadrants.map((q) => {
          const meta = QUADRANT_META[q.quadrant];
          const isSelected = selectedQuadrant === q.quadrant;
          return (
            <button
              key={q.quadrant}
              type="button"
              onClick={() =>
                handleSelectQuadrant(isSelected ? "all" : q.quadrant)
              }
              className={`rounded-2xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-lume-navy bg-blue-50/40 ring-1 ring-lume-navy"
                  : "border-slate-200/90 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                >
                  {meta.pluralLabel}
                </span>
                <span className="text-xs font-bold text-slate-500">
                  {q.count} {q.count === 1 ? "item" : "itens"}
                </span>
              </div>

              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {formatBRLCompact(q.totalContribution)}
              </p>
              <p className="text-[11px] text-slate-500">
                {formatPct(q.contributionSharePct, 0)} do lucro •{" "}
                {meta.shortDesc}
              </p>
            </button>
          );
        })}
      </section>

      {/* 3. MATRIZ DE CARDÁPIO (SEM RÓTULOS AMONTOADOS) */}
      <MenuMatrixChart
        items={menu.items}
        avgUnitsThreshold={menu.avg_units_threshold}
        avgUnitMarginThreshold={menu.avg_unit_margin_brl_threshold}
        selectedQuadrant={selectedQuadrant}
        onSelectQuadrant={handleSelectQuadrant}
        onSelectItem={setActiveItem}
      />

      {/* 4. COMBINAÇÕES DE CROSS-SELL (ÚNICO CARROSSEL NO MOBILE) */}
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-lume-navy">
              <Sparkles className="h-3.5 w-3.5" />
              Oferta ativa de adicionais no WhatsApp
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Combinações que puxam o ticket (+
              {formatBRLCompact(menu.cross_sell_total_monthly_contribution_brl)}
              /mês)
            </h3>
            <p className="text-xs text-slate-500">
              No WhatsApp os adicionais saem menos que no geral — basta sugerir
              na confirmação do pedido.
            </p>
          </div>
          <span className="shrink-0 text-[11px] text-slate-500 lg:hidden">
            Deslize →
          </span>
        </div>

        <div className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3.5 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
          {menu.cross_sell_rules.map((rule) => (
            <article
              key={`${rule.antecedent_id}-${rule.consequent_id}`}
              className="flex w-[86%] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:w-[330px] lg:w-auto"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-lume-navy">
                    {formatNum(rule.lift, 1)}× mais chance juntos
                  </span>
                  <span className="text-xs font-extrabold text-lume-emerald">
                    +{formatBRLCompact(rule.incremental_monthly_contribution_brl)}
                    /mês
                  </span>
                </div>

                <h4 className="mt-2.5 text-sm leading-snug font-bold text-slate-900">
                  {rule.antecedent_name}{" "}
                  <span className="font-normal text-slate-400">→</span>{" "}
                  {rule.consequent_name}
                </h4>

                {/* COMPARAÇÃO DE ADESÃO GERAL VS WHATSAPP */}
                <div className="mt-3 space-y-2 text-[11px]">
                  <div>
                    <div className="mb-0.5 flex justify-between text-slate-600">
                      <span>Adesão geral</span>
                      <strong className="text-slate-900">
                        {formatPct(rule.overall_attachment_pct)}
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-lume-navy"
                        style={{
                          width: `${Math.min(100, rule.overall_attachment_pct)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-0.5 flex justify-between text-slate-600">
                      <span>No WhatsApp hoje</span>
                      <strong className="text-amber-700">
                        {formatPct(rule.whatsapp_attachment_pct)}
                      </strong>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{
                          width: `${Math.min(100, rule.whatsapp_attachment_pct)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <p className="text-xs leading-relaxed text-slate-600">
                  {rule.suggested_action}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Receita potencial: +
                  {formatBRLCompact(rule.incremental_monthly_revenue_brl)}/mês
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

{/* 5. CATÁLOGO COMPLETO (CARDS NO CELULAR / TABELA NO DESKTOP) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Itens do cardápio ({filteredItems.length})
            </h3>
            <p className="text-xs text-slate-500">
              Toque em qualquer produto para comparar preço WhatsApp vs. iFood e
              ver a recomendação.
            </p>
          </div>

          {/* ORDENAÇÃO COMPACTA */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <div className="grid flex-1 grid-cols-3 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold sm:flex-none">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`rounded-lg px-2 py-1 transition ${
                    sortBy === opt.id
                      ? "bg-white text-lume-navy shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* FILTRO VISÍVEL NO CATÁLOGO */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => handleSelectQuadrant("all")}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
              selectedQuadrant === "all"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            Todos ({menu.items.length})
          </button>

          {QUADRANT_ORDER.map((q) => {
            const meta = QUADRANT_META[q];
            const count = menu.items.filter((i) => i.quadrant === q).length;
            const active = selectedQuadrant === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => handleSelectQuadrant(active ? "all" : q)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? meta.activePillClass
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    active ? "bg-white" : meta.dotClass
                  }`}
                />
                {meta.pluralLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* CARDS NATIVOS NO CELULAR */}
        <div className="mt-3.5 space-y-2.5 md:hidden">
          {mobileVisibleItems.map((item) => {
            const meta = QUADRANT_META[item.quadrant];
            return (
              <button
                key={item.item_id}
                type="button"
                onClick={() => setActiveItem(item)}
                className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5 text-left transition hover:border-lume-navy/40 hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {item.category}
                      </span>
                      {item.is_prep_bottleneck && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Gargalo
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 truncate text-sm font-bold text-slate-900">
                      {item.name}
                    </h4>
                  </div>

                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-slate-200/80 bg-white p-2">
                    <span className="block text-[10px] text-slate-500">
                      Lucro (90d)
                    </span>
                    <strong className="mt-0.5 block text-emerald-700">
                      {formatBRLCompact(item.total_contribution)}
                    </strong>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-2">
                    <span className="block text-[10px] text-slate-500">
                      Sobra / un.
                    </span>
                    <strong className="mt-0.5 block text-slate-900">
                      {formatBRL(item.unit_contribution_margin)}
                    </strong>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-2">
                    <span className="block text-[10px] text-slate-500">
                      Vendas
                    </span>
                    <strong className="mt-0.5 block text-slate-900">
                      {item.units_sold.toLocaleString("pt-BR")} un.
                    </strong>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {formatMin(item.prep_time_min)} (
                    {formatBRL(item.contribution_per_prep_min)}/min)
                  </span>
                  <span>
                    Margem {formatPct(item.margin_pct)} • iFood{" "}
                    <strong
                      className={
                        item.ifood_margin_pct < 25
                          ? "text-rose-700"
                          : "text-slate-700"
                      }
                    >
                      {formatPct(item.ifood_margin_pct)}
                    </strong>
                  </span>
                </div>
              </button>
            );
          })}

          {filteredItems.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllMobile((v) => !v)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-lume-navy transition hover:bg-slate-50"
            >
              {showAllMobile
                ? "Mostrar apenas os 3 primeiros"
                : `Ver todos os ${filteredItems.length} itens`}
            </button>
          )}
        </div>

        {/* TABELA LIMPA NO DESKTOP */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Item</th>
                <th className="px-3 py-2.5">Classificação</th>
                <th className="px-3 py-2.5 text-right">Vendas</th>
                <th className="px-3 py-2.5 text-right">Sobra / un.</th>
                <th className="px-3 py-2.5 text-right">Margem (iFood)</th>
                <th className="px-3 py-2.5 text-right">Preparo</th>
                <th className="py-2.5 pl-3 text-right">Lucro (90d)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const meta = QUADRANT_META[item.quadrant];
                return (
                  <tr
                    key={item.item_id}
                    onClick={() => setActiveItem(item)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900">
                          {item.name}
                        </span>
                        {item.is_prep_bottleneck && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Gargalo
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {item.category} • {formatBRL(item.price_balcao)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-700">
                      {item.units_sold.toLocaleString("pt-BR")} un.
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">
                      {formatBRL(item.unit_contribution_margin)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className="font-semibold text-slate-900">
                        {formatPct(item.margin_pct)}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          item.ifood_margin_pct < 25
                            ? "font-semibold text-rose-600"
                            : "text-slate-400"
                        }`}
                      >
                        iFood: {formatPct(item.ifood_margin_pct)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600">
                      {formatMin(item.prep_time_min)}
                      <span className="block text-[10px] text-emerald-700">
                        {formatBRL(item.contribution_per_prep_min)}/min
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right font-bold text-emerald-700">
                      {formatBRLCompact(item.total_contribution)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {/* BOTTOM SHEET DE DETALHES DO ITEM */}
      <MenuItemDetailSheet
        item={activeItem}
        onClose={() => setActiveItem(null)}
      />
    </div>
  );
}