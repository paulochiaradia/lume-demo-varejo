import { useMemo, useState } from "react";
import {
  ArrowRight,
  CreditCard,
  Flame,
  Info,
  ShoppingBag,
  Star,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import type { TabId } from "../App";
import { ChannelsDonutChart } from "../components/charts/ChannelsDonutChart";
import { WeekdayOverviewChart } from "../components/charts/WeekdayOverviewChart";
import type {
  CampaignSection,
  DashboardMetadata,
  ExecutiveSection,
  FinanceSection,
  KpiMetric,
  MenuSection,
  OperationsSection,
} from "../types/dashboard";
import {
  formatBRL,
  formatBRLApprox,
  formatBRLCompact,
  formatDelta,
  formatNum,
  formatPct,
} from "../utils/format";

interface ExecutiveTabProps {
  metadata: DashboardMetadata;
  executive: ExecutiveSection;
  finance: FinanceSection;
  menu: MenuSection;
  operations: OperationsSection;
  campaign: CampaignSection;
  onNavigate: (tab: TabId) => void;
}

type PodiumMode = "profit" | "units";

const PAYMENT_META: Record<
  string,
  { bar: string; dot: string; settlement: string }
> = {
  ifood_online: {
    bar: "bg-amber-500",
    dot: "bg-amber-500",
    settlement: "Repasse iFood",
  },
  pix: {
    bar: "bg-emerald-600",
    dot: "bg-emerald-600",
    settlement: "Cai na hora",
  },
  credit: {
    bar: "bg-lume-navy",
    dot: "bg-lume-navy",
    settlement: "Em 30 dias",
  },
  debit: {
    bar: "bg-sky-500",
    dot: "bg-sky-500",
    settlement: "Em 1 dia útil",
  },
  vr_va: {
    bar: "bg-rose-500",
    dot: "bg-rose-500",
    settlement: "Em 30 dias",
  },
  cash: {
    bar: "bg-slate-400",
    dot: "bg-slate-400",
    settlement: "Cai na hora",
  },
};

function getDeltaPillClass(kpi: KpiMetric | undefined): string {
  if (!kpi || kpi.delta_value === null || Math.abs(kpi.delta_value) < 0.005) {
    return "bg-slate-100 text-slate-600";
  }
  const favorable = kpi.higher_is_better
    ? kpi.delta_value > 0
    : kpi.delta_value < 0;
  if (favorable) return "bg-emerald-50 text-emerald-700";
  return kpi.status === "critical"
    ? "bg-rose-50 text-rose-700"
    : "bg-amber-50 text-amber-800";
}

export function ExecutiveTab({
  metadata,
  executive,
  finance,
  menu,
  operations,
  campaign,
  onNavigate,
}: ExecutiveTabProps) {
  const [showBasisNote, setShowBasisNote] = useState(false);
  const [podiumMode, setPodiumMode] = useState<PodiumMode>("profit");

  const kpiById = Object.fromEntries(
    executive.kpis.map((k) => [k.id, k])
  ) as Record<string, KpiMetric | undefined>;

  const revKpi = kpiById["gross_revenue"];
  const contribKpi = kpiById["contribution_margin"];
  const marginPctKpi = kpiById["contribution_margin_pct"];
  const ticketKpi = kpiById["avg_ticket"];
  const cancelKpi = kpiById["cancel_rate"];
  const ratingKpi = kpiById["avg_rating"];

  const { customer_summary: cs, payment_methods } = executive;

  const totalPaymentFees90d = payment_methods.reduce(
    (sum, pm) => sum + pm.total_fees_brl,
    0
  );
  const instantCashSharePct = payment_methods
    .filter((pm) => pm.method_id === "pix" || pm.method_id === "cash")
    .reduce((sum, pm) => sum + pm.revenue_share_pct, 0);

  const completedOrders90d = finance.channels.reduce(
    (sum, ch) => sum + ch.orders,
    0
  );

  const rankedTop5 = useMemo(() => {
    const copy = [...menu.items];
    if (podiumMode === "profit") {
      copy.sort((a, b) => b.total_contribution - a.total_contribution);
    } else {
      copy.sort((a, b) => b.units_sold - a.units_sold);
    }
    return copy.slice(0, 5);
  }, [menu.items, podiumMode]);

  // Ordem visual do pódio: 2º (esquerda), 1º (centro/destaque), 3º (direita)
  const podiumSlots = [
    rankedTop5[1]
      ? {
          rank: 2,
          item: rankedTop5[1],
          cardClass: "border-slate-200 bg-slate-50/90 min-h-[158px]",
          badgeClass: "bg-slate-200 text-slate-700",
        }
      : null,
    rankedTop5[0]
      ? {
          rank: 1,
          item: rankedTop5[0],
          cardClass:
            "border-amber-300 bg-gradient-to-b from-amber-50/90 to-white shadow-xs min-h-[176px]",
          badgeClass: "bg-amber-400 text-amber-950",
        }
      : null,
    rankedTop5[2]
      ? {
          rank: 3,
          item: rankedTop5[2],
          cardClass: "border-orange-200/80 bg-orange-50/40 min-h-[146px]",
          badgeClass: "bg-orange-200 text-orange-900",
        }
      : null,
  ].filter((slot): slot is NonNullable<typeof slot> => slot !== null);

  const remainingTopItems = rankedTop5.slice(3, 5);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* CARTÃO PRINCIPAL: PULSO DO NEGÓCIO */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
            Visão Geral • últimos {metadata.days} dias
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
              Faturamento médio / mês
            </span>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {formatBRLCompact(finance.monthly_gross_revenue_brl)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              {revKpi?.delta_value !== null && revKpi && (
                <span className="rounded-md bg-white/15 px-1.5 py-0.5 font-semibold text-emerald-200">
                  {formatDelta(revKpi.delta_value, revKpi.delta_unit)}
                </span>
              )}
              <span className="text-blue-200/90">
                90d: {formatBRLCompact(revKpi?.value ?? 0)}
              </span>
            </div>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="text-[11px] text-blue-200">
              Margem de contribuição / mês
            </span>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-emerald-300 sm:text-3xl">
              {formatBRLCompact(finance.monthly_contribution_margin_brl)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="rounded-md bg-emerald-400/20 px-1.5 py-0.5 font-semibold text-emerald-200">
                {formatPct(marginPctKpi?.value ?? 0)}
              </span>
              {contribKpi?.delta_value !== null && contribKpi && (
                <span className="text-blue-200/90">
                  {formatDelta(contribKpi.delta_value, contribKpi.delta_unit)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* GANCHO DE OPORTUNIDADE */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-blue-100">
            <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>
              Ganho mapeado:{" "}
              <strong className="text-emerald-300">
                {formatBRLApprox(executive.recoverable_monthly_contribution_brl)}
                /mês
              </strong>{" "}
              (+{formatPct(executive.recoverable_uplift_pct)})
            </span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate("finance")}
            className="inline-flex items-center gap-1 font-semibold text-white hover:underline"
          >
            Ver como chegar a esse ganho
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {showBasisNote && (
          <div className="mt-3 rounded-2xl bg-black/20 p-3 text-xs leading-relaxed text-blue-100">
            <strong>Margem de contribuição:</strong> receita após CMV,
            comissões, taxas de pagamento, cupons, embalagem e entrega — antes
            de folha, aluguel e custos fixos (editáveis na aba{" "}
            <strong>Caixa</strong>).
          </div>
        )}
      </section>

      {/* GRADE 2x2: CLIENTES, PEDIDOS, CANCELAMENTOS E AVALIAÇÃO */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-lume-navy" />
            Clientes ativos (90d)
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {cs.unique_customers.toLocaleString("pt-BR")}
          </p>
          <div className="mt-1.5 space-y-1">
            <span className="inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {formatPct(cs.repeat_rate_pct)} voltam a comprar
            </span>
            <p className="text-[11px] text-slate-500">
              {formatNum(cs.avg_orders_per_customer, 1)} pedidos por cliente
            </p>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <ShoppingBag className="h-3.5 w-3.5 text-lume-navy" />
            Pedidos concluídos
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {completedOrders90d.toLocaleString("pt-BR")}
          </p>
          <div className="mt-1.5 space-y-1">
            <span className="inline-block rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-lume-navy">
              Ticket médio {formatBRL(ticketKpi?.value ?? 0)}
            </span>
            {ticketKpi?.delta_value !== null && ticketKpi && (
              <p className="text-[11px] text-slate-500">
                {formatDelta(ticketKpi.delta_value, ticketKpi.delta_unit)} vs.
                mês anterior
              </p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Flame className="h-3.5 w-3.5 text-rose-600" />
            Cancelamentos
          </div>
          <p className="mt-1 text-xl font-bold text-rose-700">
            {formatPct(cancelKpi?.value ?? 0)}
          </p>
          <div className="mt-1.5 space-y-1">
            {cancelKpi?.delta_value !== null && cancelKpi && (
              <span
                className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${getDeltaPillClass(cancelKpi)}`}
              >
                {formatDelta(cancelKpi.delta_value, cancelKpi.delta_unit)}
              </span>
            )}
            <p className="text-[11px] text-rose-600">
              {formatPct(operations.peak_cancel_rate_pct)} no pico (sex/sáb)
            </p>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Star className="h-3.5 w-3.5 text-amber-500" />
            Avaliação média
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatNum(ratingKpi?.value ?? 0, 2)}{" "}
            <span className="text-xs font-medium text-slate-400">/ 5</span>
          </p>
          <div className="mt-1.5 space-y-1">
            {ratingKpi?.delta_value !== null && ratingKpi && (
              <span
                className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${getDeltaPillClass(ratingKpi)}`}
              >
                {formatDelta(ratingKpi.delta_value, ratingKpi.delta_unit)}
              </span>
            )}
            <p className="text-[11px] text-slate-500">
              Acima de 60 min:{" "}
              <strong className="text-rose-700">
                {formatNum(operations.over_60m_avg_rating, 2)}
              </strong>
            </p>
          </div>
        </article>
      </section>

      {/* FATURAMENTO POR DIA DA SEMANA + PREVISÃO 14D */}
      <WeekdayOverviewChart
        days={campaign.weekday_capacity}
        benchmark={campaign.mon_tue_to_wed_benchmark}
        forecastSummary={executive.forecast_summary}
      />

      {/* CANAIS (ROSCA) + MEIOS DE PAGAMENTO (BARRA SEGMENTADA + GRADE 2x3) */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* CANAIS DE VENDA: ROSCA */}
        <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-lume-navy">
                <Wallet className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Canais de Venda
                </h3>
                <p className="text-[11px] text-slate-500">
                  Fatia da receita, sobra por pedido e margem
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("finance")}
              className="inline-flex items-center gap-1 text-xs font-bold text-lume-navy hover:underline"
            >
              Ver Caixa
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <ChannelsDonutChart channels={finance.channels} />
        </section>

        {/* MEIOS DE PAGAMENTO: BARRA SEGMENTADA + CHIPS */}
        <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CreditCard className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Meios de Pagamento
              </h3>
              <p className="text-[11px] text-slate-500">
                Como o cliente paga, prazo de entrada e taxa média
              </p>
            </div>
          </div>

          {/* RESUMO DE LIQUIDEZ E TAXAS EM FORMATO COMPACTO */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
            <span className="text-slate-600">
              Cai na hora (Pix e dinheiro):{" "}
              <strong className="text-emerald-700">
                {formatPct(instantCashSharePct)}
              </strong>
            </span>
            <span className="text-slate-600">
              Taxas (90d):{" "}
              <strong className="text-slate-900">
                {formatBRLCompact(totalPaymentFees90d)}
              </strong>
            </span>
          </div>

          {/* BARRA ÚNICA SEGMENTADA */}
          <div
            role="img"
            aria-label="Distribuição dos meios de pagamento"
            className="mt-3 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100"
          >
            {payment_methods.map((pm) => {
              const meta = PAYMENT_META[pm.method_id] ?? {
                bar: "bg-slate-400",
              };
              return (
                <div
                  key={pm.method_id}
                  title={`${pm.label}: ${formatPct(pm.revenue_share_pct)}`}
                  className={`h-full first:rounded-l-full last:rounded-r-full ${meta.bar}`}
                  style={{
                    width: `${Math.max(1.5, pm.revenue_share_pct)}%`,
                  }}
                />
              );
            })}
          </div>

          {/* GRADE 2x3 DE CHIPS ROTULADOS */}
          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {payment_methods.map((pm) => {
              const meta = PAYMENT_META[pm.method_id] ?? {
                dot: "bg-slate-400",
                settlement: pm.settlement_label,
              };
              return (
                <div
                  key={pm.method_id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`}
                      />
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {pm.short_label}
                      </span>
                    </span>
                    <strong className="shrink-0 text-xs text-slate-900">
                      {formatPct(pm.revenue_share_pct, 1)}
                    </strong>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px]">
                    <span className="truncate text-slate-500">
                      {meta.settlement}
                    </span>
                    <span
                      className={`shrink-0 font-semibold ${
                        pm.effective_fee_pct >= 5
                          ? "text-rose-600"
                          : pm.effective_fee_pct <= 0.5
                            ? "text-emerald-700"
                            : "text-slate-600"
                      }`}
                    >
                      taxa {formatPct(pm.effective_fee_pct, 1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* PÓDIO DO CARDÁPIO: MAIS LUCRATIVOS | MAIS VENDIDOS */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Trophy className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pódio do Cardápio (90 dias)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {podiumMode === "profit"
                    ? "Itens que mais geram lucro total no período"
                    : "Itens com maior volume de saída na cozinha"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("menu")}
              className="inline-flex items-center gap-1 text-xs font-bold text-lume-navy hover:underline sm:hidden"
            >
              Cardápio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold sm:w-auto">
              <button
                type="button"
                onClick={() => setPodiumMode("profit")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  podiumMode === "profit"
                    ? "bg-white text-lume-navy shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Mais lucrativos
              </button>
              <button
                type="button"
                onClick={() => setPodiumMode("units")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  podiumMode === "units"
                    ? "bg-white text-lume-navy shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Mais vendidos
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("menu")}
              className="hidden items-center gap-1 text-xs font-bold text-lume-navy hover:underline sm:inline-flex"
            >
              Ver Cardápio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* DEGRAUS 2º — 1º — 3º PADRONIZADOS */}
        {podiumSlots.length > 0 && (
          <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">
            {podiumSlots.map(({ rank, item, cardClass, badgeClass }) => (
              <div
                key={item.item_id}
                className={`flex flex-col justify-between rounded-2xl border p-2.5 text-center sm:p-3.5 ${cardClass}`}
              >
                <div>
                  <span
                    className={`mx-auto inline-flex h-6 items-center justify-center gap-1 rounded-full px-2 text-[11px] font-extrabold ${badgeClass}`}
                  >
                    {rank === 1 && <Trophy className="h-3 w-3" />}
                    {rank}º
                  </span>
                  <h4 className="mt-2 line-clamp-2 text-[11px] leading-tight font-bold text-slate-900 sm:text-xs">
                    {item.name}
                  </h4>
                  <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                    {item.category}
                  </span>
                </div>

                <div className="mt-2.5 space-y-1">
                  {podiumMode === "profit" ? (
                    <>
                      <p className="text-sm font-extrabold text-lume-emerald sm:text-base">
                        {formatBRLCompact(item.total_contribution)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        lucro • {item.units_sold.toLocaleString("pt-BR")} un.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-extrabold text-slate-900 sm:text-base">
                        {item.units_sold.toLocaleString("pt-BR")} un.
                      </p>
                      <p className="text-[10px] font-semibold text-lume-emerald">
                        lucro {formatBRLCompact(item.total_contribution)}
                      </p>
                    </>
                  )}
                  <p className="border-t border-slate-200/70 pt-1 text-[10px] text-slate-500">
                    receita {formatBRLCompact(item.revenue)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4º E 5º LUGARES COM OS MESMOS CAMPOS ROTULADOS */}
        {remainingTopItems.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3">
            {remainingTopItems.map((item, idx) => (
              <div
                key={item.item_id}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-bold text-slate-600 shadow-2xs">
                    {idx + 4}º
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900">
                      {item.name}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {item.category} • receita {formatBRLCompact(item.revenue)}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  {podiumMode === "profit" ? (
                    <>
                      <span className="block font-bold text-lume-emerald">
                        {formatBRLCompact(item.total_contribution)}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        lucro • {item.units_sold.toLocaleString("pt-BR")} un.
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="block font-bold text-slate-900">
                        {item.units_sold.toLocaleString("pt-BR")} un.
                      </span>
                      <span className="text-[11px] font-semibold text-lume-emerald">
                        lucro {formatBRLCompact(item.total_contribution)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}