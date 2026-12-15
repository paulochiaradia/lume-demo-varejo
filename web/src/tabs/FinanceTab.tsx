import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  ChevronDown,
  ChevronUp,
  Info,
  Scale,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ChannelComparisonChart } from "../components/charts/ChannelComparisonChart";
import { DreWaterfallChart } from "../components/charts/DreWaterfallChart";
import type { FinanceSection } from "../types/dashboard";
import {
  calculateFixedCostSimulation,
  calculateMigrationSimulation,
} from "../utils/financeFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatBRLZero,
  formatPct,
} from "../utils/format";

interface FinanceTabProps {
  finance: FinanceSection;
}

const CHANNEL_DOT: Record<string, string> = {
  ifood: "bg-amber-500",
  whatsapp_proprio: "bg-emerald-600",
  balcao_salao: "bg-lume-navy",
};

export function FinanceTab({ finance }: FinanceTabProps) {
  const [showBasisNote, setShowBasisNote] = useState(false);

  // Simulador 1: Custos Fixos
  const [fixedCostsMonthly, setFixedCostsMonthly] = useState<number>(
    finance.default_fixed_costs_monthly_brl
  );

  // Simulador 2: Migração iFood -> WhatsApp
  const [migrationPct, setMigrationPct] = useState<number>(
    finance.simulator.default_migration_pct
  );
  const [includeLossLeakFix, setIncludeLossLeakFix] = useState<boolean>(true);
  const [showMigrationPremises, setShowMigrationPremises] =
    useState<boolean>(false);
  const [whatsappIncentiveDiscountPct, setWhatsappIncentiveDiscountPct] =
    useState<number>(0);

  const fixedSim = useMemo(
    () => calculateFixedCostSimulation(finance, fixedCostsMonthly),
    [finance, fixedCostsMonthly]
  );

  const migSim = useMemo(
    () =>
      calculateMigrationSimulation(finance, {
        migrationPct,
        includeLossLeakFix,
        whatsappIncentiveDiscountPct,
      }),
    [
      finance,
      migrationPct,
      includeLossLeakFix,
      whatsappIncentiveDiscountPct,
    ]
  );

  const fixedSliderMax = Math.max(
    80000,
    Math.ceil((finance.monthly_contribution_margin_brl * 1.4) / 5000) * 5000
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO DO CAIXA + PONTO DE EQUILÍBRIO AO VIVO */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
            <Wallet className="h-3.5 w-3.5" />
            Caixa & Margem • média mensal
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
              Margem de contribuição / mês
            </span>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {formatBRLCompact(fixedSim.monthlyContributionMarginBrl)}
            </p>
            <span className="mt-1 inline-block rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold text-blue-100">
              {formatPct(fixedSim.contributionMarginPct)} da receita
            </span>
          </div>

          <div className="border-l border-white/15 pl-4">
            <span className="text-[11px] text-blue-200">
              Lucro líquido estimado / mês
            </span>
            <p
              className={`mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl ${
                fixedSim.isLoss ? "text-rose-300" : "text-emerald-300"
              }`}
            >
              {fixedSim.isLoss ? "-" : ""}
              {formatBRLCompact(
                Math.abs(fixedSim.estimatedNetProfitMonthlyBrl)
              )}
            </p>
            <span
              className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                fixedSim.isLoss
                  ? "bg-rose-500/30 text-rose-100"
                  : "bg-emerald-400/20 text-emerald-200"
              }`}
            >
              {fixedSim.isLoss ? "déficit " : "margem líquida "}
              {formatPct(Math.abs(fixedSim.netMarginPct))}
            </span>
          </div>
        </div>

        {/* PONTO DE EQUILÍBRIO */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-blue-100">
            <Scale className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>
              Ponto de equilíbrio:{" "}
              <strong className="text-white">
                {fixedSim.breakEvenMonthlyRevenueBrl !== null
                  ? `${formatBRLCompact(fixedSim.breakEvenMonthlyRevenueBrl)}/mês`
                  : "—"}
              </strong>
              {fixedSim.breakEvenDailyRevenueBrl !== null && (
                <span className="text-blue-200">
                  {" "}
                  ({formatBRLCompact(fixedSim.breakEvenDailyRevenueBrl)}/dia)
                </span>
              )}
            </span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              fixedSim.isLoss
                ? "bg-rose-500/30 text-rose-100"
                : "bg-emerald-400/20 text-emerald-200"
            }`}
          >
            {fixedSim.isLoss
              ? `faltam ${formatBRLCompact(fixedSim.revenueShortfallMonthlyBrl)}/mês`
              : `folga de ${formatPct(fixedSim.safetyMarginPct, 0)}`}
          </span>
        </div>

        {showBasisNote && (
          <div className="mt-3 rounded-2xl bg-black/20 p-3 text-xs leading-relaxed text-blue-100">
            <strong>Margem de contribuição</strong> é o que sobra das vendas
            após insumos (CMV), comissões, taxas de pagamento, cupons, embalagem
            e entrega. Subtraindo os <strong>custos fixos mensais</strong>{" "}
            (folha, aluguel, energia e impostos fixos), chega-se ao{" "}
            <strong>lucro líquido estimado</strong>.
          </div>
        )}
      </section>

      {/* 2. AJUSTE DE CUSTOS FIXOS */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Custos fixos mensais (premissa editável)
            </h3>
            <p className="text-xs text-slate-500">
              Ajuste folha, aluguel, energia e encargos para simular seu caixa
              real.
            </p>
          </div>
          <strong className="shrink-0 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-lume-navy">
            {formatBRLZero(fixedCostsMonthly)}
          </strong>
        </div>

        <input
          aria-label="Custos fixos mensais"
          type="range"
          min={10000}
          max={fixedSliderMax}
          step={500}
          value={fixedCostsMonthly}
          onChange={(e) => setFixedCostsMonthly(Number(e.target.value))}
          className="mt-3.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
        />

        <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
          <span>R$ 10 mil</span>
          <span>Base: {formatBRLCompact(finance.default_fixed_costs_monthly_brl)}</span>
          <span>{formatBRLCompact(fixedSliderMax)}</span>
        </div>

        {fixedSim.isLoss && (
          <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <strong className="block font-bold text-rose-800">
                Atenção: custos fixos acima da margem de contribuição
              </strong>
              <p className="mt-0.5 leading-relaxed">
                Com fixos de {formatBRLCompact(fixedCostsMonthly)}, a operação
                fecha no negativo em{" "}
                <strong>
                  {formatBRLCompact(
                    Math.abs(fixedSim.estimatedNetProfitMonthlyBrl)
                  )}
                  /mês
                </strong>
                . Seria preciso faturar mais{" "}
                <strong>
                  {formatBRLCompact(fixedSim.revenueShortfallMonthlyBrl)}/mês
                </strong>{" "}
                ou elevar a margem por canal.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 3. A CADA R$ 100 + CASCATA HORIZONTAL */}
      <DreWaterfallChart steps={finance.dre_waterfall} />

      {/* 4. SIMULADOR DE MIGRAÇÃO (IFOOD -> WHATSAPP) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-lume-navy">
          <Calculator className="h-3.5 w-3.5" />
          Simulador de migração de canal
        </div>
        <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">
          Quanto fica no caixa ao migrar pedidos do iFood para o WhatsApp?
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Diferença atual de margem por pedido:{" "}
          <strong className="text-emerald-700">
            +{formatBRL(migSim.baseGainPerOrderBrl)}
          </strong>{" "}
          (WhatsApp{" "}
          {formatBRL(finance.simulator.whatsapp_avg_contribution_per_order)} vs.
          iFood {formatBRL(finance.simulator.ifood_avg_contribution_per_order)}
          ).
        </p>

        {/* SLIDER PRINCIPAL */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
            <label
              htmlFor="fin-migration"
              className="font-medium text-slate-700"
            >
              Pedidos do iFood migrados (hipótese)
            </label>
            <strong className="shrink-0 text-lume-navy">
              {migrationPct}% ({migSim.migratedOrdersMonthly} ped./mês)
            </strong>
          </div>
          <input
            id="fin-migration"
            type="range"
            min={0}
            max={50}
            step={5}
            value={migrationPct}
            onChange={(e) => setMigrationPct(Number(e.target.value))}
            className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-400">
            <span>0% (atual)</span>
            <span>{finance.simulator.default_migration_pct}% (base)</span>
            <span>50%</span>
          </div>
        </div>

        {/* CHECKBOX COMPROVADO: TRAVAR CUPONS CUMULATIVOS */}
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
          <input
            type="checkbox"
            checked={includeLossLeakFix}
            onChange={(e) => setIncludeLossLeakFix(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-lume-navy"
          />
          <span className="leading-relaxed text-slate-700">
            <strong className="text-slate-900">
              Vazamento comprovado: travar cupons cumulativos (+
              {formatBRL(finance.simulator.ifood_loss_orders_monthly_leak_brl)}
              /mês)
            </strong>{" "}
            — estanca imediatamente os pedidos do iFood que hoje fecham com
            margem negativa.
          </span>
        </label>

        {/* PREMISSA RECOLHÍVEL: DESCONTO DE INCENTIVO NO WHATSAPP */}
        <div className="mt-3 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowMigrationPremises((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-lume-navy"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Ajustar premissas (desconto mantido no WhatsApp:{" "}
              {formatPct(whatsappIncentiveDiscountPct, 0)})
            </span>
            {showMigrationPremises ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showMigrationPremises && (
            <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="flex justify-between text-xs">
                <label
                  htmlFor="fin-incentive"
                  className="font-medium text-slate-700"
                >
                  Desconto recorrente no WhatsApp (se houver)
                </label>
                <strong className="text-slate-900">
                  {formatPct(whatsappIncentiveDiscountPct, 0)} (-
                  {formatBRL(migSim.incentiveCostPerOrderBrl)}/ped.)
                </strong>
              </div>
              <input
                id="fin-incentive"
                type="range"
                min={0}
                max={25}
                step={1}
                value={whatsappIncentiveDiscountPct}
                onChange={(e) =>
                  setWhatsappIncentiveDiscountPct(Number(e.target.value))
                }
                className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-amber-600"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Ganho líquido por pedido migrado após incentivo:{" "}
                <strong
                  className={
                    migSim.netGainPerOrderBrl >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }
                >
                  {migSim.netGainPerOrderBrl >= 0 ? "+" : ""}
                  {formatBRL(migSim.netGainPerOrderBrl)}
                </strong>
                .
              </p>
            </div>
          )}
        </div>

        {/* ALERTA NEGATIVO OBRIGATÓRIO */}
        {migSim.hasNegativeAlert && migSim.alertReason && (
          <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <strong className="block font-bold text-rose-800">
                Atenção: incentivo acima da vantagem do canal
              </strong>
              <p className="mt-0.5 leading-relaxed">{migSim.alertReason}</p>
            </div>
          </div>
        )}

        {/* RESULTADO CONSOLIDADO */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div
            className={`rounded-2xl border p-3.5 ${
              migSim.totalMonthlyGainBrl >= 0
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-rose-300 bg-rose-50"
            }`}
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-700" />
              Margem adicional / mês
            </span>
            <p
              className={`mt-1 text-xl font-extrabold ${
                migSim.totalMonthlyGainBrl >= 0
                  ? "text-emerald-800"
                  : "text-rose-700"
              }`}
            >
              {migSim.totalMonthlyGainBrl >= 0 ? "+" : ""}
              {formatBRLCompact(migSim.totalMonthlyGainBrl)}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Comprovado: {formatBRLCompact(migSim.provenMonthlyGainBrl)} •
              Hipótese:{" "}
              {migSim.hypothesisMonthlyGainBrl >= 0 ? "+" : ""}
              {formatBRLCompact(migSim.hypothesisMonthlyGainBrl)}
            </p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
            <span className="block text-[11px] font-semibold text-lume-navy">
              Projeção em 12 meses
            </span>
            <p
              className={`mt-1 text-xl font-extrabold ${
                migSim.totalAnnualGainBrl >= 0
                  ? "text-lume-navy"
                  : "text-rose-700"
              }`}
            >
              {migSim.totalAnnualGainBrl >= 0 ? "+" : ""}
              {formatBRLCompact(migSim.totalAnnualGainBrl)}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Mantendo o ritmo mensal simulado
            </p>
          </div>
        </div>
      </section>

      {/* 5. COMPARATIVO POR CANAL: GRÁFICO + CARDS NO MOBILE / TABELA NO DESKTOP */}
      <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-2">
          <h3 className="text-sm font-bold text-slate-900">
            Faturamento vs. Margem por Canal (90 dias)
          </h3>
          <p className="text-xs text-slate-500">
            O volume alto no marketplace mascara o quanto taxas e cupons
            consomem da sobra.
          </p>
        </div>

        <ChannelComparisonChart channels={finance.channels} />

        {/* CARDS NATIVOS NO CELULAR (ZERO TABELA CORTADA) */}
        <div className="mt-4 space-y-2.5 md:hidden">
          {finance.channels.map((ch) => {
            const feesAndCoupons =
              ch.commission_total +
              ch.payment_fees_total +
              ch.coupon_cost_total;
            const dotClass = CHANNEL_DOT[ch.channel_id] ?? "bg-slate-400";

            return (
              <article
                key={ch.channel_id}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`}
                    />
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {ch.label}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {ch.orders.toLocaleString("pt-BR")} pedidos (
                        {formatPct(ch.order_share_pct)}) • ticket{" "}
                        {formatBRL(ch.avg_ticket)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                      ch.contribution_margin_pct >= 40
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    margem {formatPct(ch.contribution_margin_pct)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-slate-200/80 bg-white p-2">
                    <span className="block text-[10px] text-slate-500">
                      Faturamento
                    </span>
                    <strong className="mt-0.5 block text-slate-900">
                      {formatBRLCompact(ch.gross_revenue)}
                    </strong>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-2">
                    <span className="block text-[10px] text-slate-500">
                      Taxas + cupons
                    </span>
                    <strong className="mt-0.5 block text-rose-700">
                      -{formatBRLCompact(feesAndCoupons)}
                    </strong>
                  </div>

                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-2">
                    <span className="block text-[10px] text-emerald-800">
                      Sobra / pedido
                    </span>
                    <strong className="mt-0.5 block text-emerald-800">
                      {formatBRL(ch.contribution_per_order)}
                    </strong>
                  </div>
                </div>

                {ch.loss_making_orders_count > 0 && (
                  <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {ch.loss_making_orders_count} pedidos com margem negativa (
                    {formatPct(ch.loss_making_orders_pct)}) por cupons
                    cumulativos.
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* TABELA LIMPA NO DESKTOP */}
        <div className="mt-5 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Canal</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Faturamento</th>
                <th className="px-3 py-2.5 text-right">Taxas + Cupons</th>
                <th className="px-3 py-2.5 text-right">Margem (90d)</th>
                <th className="px-3 py-2.5 text-right">Sobra / pedido</th>
                <th className="py-2.5 pl-3 text-right">Margem (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {finance.channels.map((ch) => {
                const feesAndCoupons =
                  ch.commission_total +
                  ch.payment_fees_total +
                  ch.coupon_cost_total;
                return (
                  <tr key={ch.channel_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <span className="font-bold text-slate-900">
                        {ch.label}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Ticket {formatBRL(ch.avg_ticket)}
                        {ch.loss_making_orders_count > 0 && (
                          <span className="ml-1.5 font-semibold text-rose-600">
                            • {ch.loss_making_orders_count} no prejuízo
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-700">
                      {ch.orders.toLocaleString("pt-BR")}
                      <span className="block text-[10px] text-slate-400">
                        {formatPct(ch.order_share_pct)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-slate-900">
                      {formatBRLCompact(ch.gross_revenue)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-rose-700">
                      -{formatBRLCompact(feesAndCoupons)}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-emerald-700">
                      {formatBRLCompact(ch.contribution_margin)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">
                      {formatBRL(ch.contribution_per_order)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <span
                        className={`inline-block rounded-lg px-2 py-0.5 font-bold ${
                          ch.contribution_margin_pct >= 40
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {formatPct(ch.contribution_margin_pct)}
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