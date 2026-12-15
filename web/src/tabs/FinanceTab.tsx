import { useState } from "react";
import { AlertTriangle, Building2, SlidersHorizontal } from "lucide-react";
import { ChannelComparisonChart } from "../components/charts/ChannelComparisonChart";
import { DreWaterfallChart } from "../components/charts/DreWaterfallChart";
import type { FinanceSection } from "../types/dashboard";
import { formatBRL, formatBRLZero, formatPct } from "../utils/format";

interface FinanceTabProps {
  finance: FinanceSection;
}

export function FinanceTab({ finance }: FinanceTabProps) {
  const { simulator, channels, dre_waterfall } = finance;
  const [migrationPct, setMigrationPct] = useState<number>(
    simulator.default_migration_pct
  );
  const [blockLossCoupons, setBlockLossCoupons] = useState<boolean>(true);
  const [fixedCostsMonthly, setFixedCostsMonthly] = useState<number>(
    finance.default_fixed_costs_monthly_brl
  );

  const migratedOrdersMonthly = Math.round(
    simulator.monthly_ifood_orders * (migrationPct / 100)
  );
  const contribGainPerOrder = Math.max(
    0,
    simulator.whatsapp_avg_contribution_per_order -
      simulator.ifood_avg_contribution_per_order
  );
  const migrationMonthlyGain = migratedOrdersMonthly * contribGainPerOrder;
  const leakRecoveryMonthly = blockLossCoupons
    ? simulator.ifood_loss_orders_monthly_leak_brl
    : 0;
  const totalMonthlyGain = migrationMonthlyGain + leakRecoveryMonthly;
  const totalAnnualGain = totalMonthlyGain * 12;

  const estimatedNetResultMonthly =
    finance.monthly_contribution_margin_brl - fixedCostsMonthly;
  const estimatedNetMarginPct =
    finance.monthly_gross_revenue_brl > 0
      ? (estimatedNetResultMonthly / finance.monthly_gross_revenue_brl) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* PREMISSA EDITÁVEL DE CUSTOS FIXOS (CREDIBILIDADE DRE) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-lume-graphite">
              <Building2 className="h-3.5 w-3.5" />
              Premissa Editável de Custos Fixos Mensais
            </div>
            <p className="mt-1.5 text-xs text-slate-600 sm:text-sm">
              Os gráficos abaixo medem{" "}
              <strong className="text-slate-900">Margem de Contribuição</strong>{" "}
              (após CMV, taxas, cupons, embalagem e entrega). Ajuste a estrutura
              fixa (folha, aluguel, energia e impostos fixos) para estimar o
              lucro líquido real:
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-52">
              <div className="flex justify-between text-xs">
                <label
                  htmlFor="fixed-costs-slider"
                  className="font-medium text-slate-600"
                >
                  Custos fixos / mês
                </label>
                <strong className="text-lume-navy">
                  {formatBRLZero(fixedCostsMonthly)}
                </strong>
              </div>
              <input
                id="fixed-costs-slider"
                type="range"
                min={15000}
                max={60000}
                step={1000}
                value={fixedCostsMonthly}
                onChange={(e) => setFixedCostsMonthly(Number(e.target.value))}
                className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right">
              <span className="block text-[11px] text-slate-500">
                Lucro Líquido Estimado / mês
              </span>
              <span
                className={`text-lg font-bold ${
                  estimatedNetResultMonthly >= 0
                    ? "text-lume-emerald"
                    : "text-rose-700"
                }`}
              >
                {formatBRL(estimatedNetResultMonthly)}
              </span>
              <span className="ml-1.5 text-xs font-semibold text-slate-600">
                ({formatPct(estimatedNetMarginPct)} da receita)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SIMULADOR INTERATIVO DE MIGRAÇÃO */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-lume-navy">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Simulador de Migração em Tempo Real
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
              Quanto sobra no caixa ao migrar pedidos do iFood para o Canal
              Próprio?
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Cada pedido convertido gera{" "}
              <strong className="text-lume-emerald">
                +{formatBRL(contribGainPerOrder)}
              </strong>{" "}
              em margem de contribuição adicional (
              {formatBRL(simulator.whatsapp_avg_contribution_per_order)} no
              WhatsApp vs.{" "}
              {formatBRL(simulator.ifood_avg_contribution_per_order)} no iFood).
            </p>
          </div>

          <div className="rounded-xl bg-lume-navy px-5 py-4 text-white sm:min-w-64">
            <p className="text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
              Contribuição Adicional Simulada
            </p>
            <p className="mt-1 text-2xl font-bold tracking-tight">
              +{formatBRL(totalMonthlyGain)}
              <span className="text-sm font-normal text-blue-200">/mês</span>
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-300">
              +{formatBRL(totalAnnualGain)} projetados em 12 meses
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-2 md:items-center">
          <div>
            <div className="flex items-center justify-between text-sm">
              <label
                htmlFor="migration-slider"
                className="font-medium text-slate-700"
              >
                Pedidos do iFood migrados (hipótese)
              </label>
              <span className="font-bold text-lume-navy">
                {migrationPct}% ({migratedOrdersMonthly} pedidos/mês)
              </span>
            </div>
            <input
              id="migration-slider"
              type="range"
              min={0}
              max={60}
              step={5}
              value={migrationPct}
              onChange={(e) => setMigrationPct(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>0% (atual)</span>
              <span>25% (cenário base)</span>
              <span>60%</span>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <input
              type="checkbox"
              checked={blockLossCoupons}
              onChange={(e) => setBlockLossCoupons(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-lume-navy"
            />
            <span className="text-xs text-slate-700">
              <strong className="block text-slate-900">
                Vazamento comprovado: travar cupons cumulativos (+
                {formatBRL(simulator.ifood_loss_orders_monthly_leak_brl)}/mês)
              </strong>
              Estanca imediatamente os pedidos que hoje fecham com contribuição
              negativa no iFood.
            </span>
          </label>
        </div>
      </section>

      {/* GRÁFICOS PRINCIPAIS */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DreWaterfallChart steps={dre_waterfall} />
        <ChannelComparisonChart channels={channels} />
      </div>

      {/* RAIO-X POR CANAL */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <h3 className="mb-3 text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Detalhamento por Canal (90 dias)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Canal</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Faturamento</th>
                <th className="px-3 py-2.5 text-right">Taxas + Cupons</th>
                <th className="px-3 py-2.5 text-right">Contribuição</th>
                <th className="px-3 py-2.5 text-right">Margem</th>
                <th className="py-2.5 pl-3 text-right">Pedidos Negativos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {channels.map((ch) => {
                const feesAndCoupons =
                  ch.commission_total +
                  ch.payment_fees_total +
                  ch.coupon_cost_total;
                const hasLoss = ch.loss_making_orders_count > 0;
                return (
                  <tr key={ch.channel_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-semibold text-slate-900">
                      {ch.label}
                      <span className="block text-[11px] font-normal text-slate-500">
                        Ticket: {formatBRL(ch.avg_ticket)} • Contrib./ped.:{" "}
                        {formatBRL(ch.contribution_per_order)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {ch.orders.toLocaleString("pt-BR")}
                      <span className="block text-[11px] text-slate-400">
                        {formatPct(ch.order_share_pct)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-900">
                      {formatBRL(ch.gross_revenue)}
                    </td>
                    <td className="px-3 py-3 text-right text-rose-600">
                      -{formatBRL(feesAndCoupons)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-lume-emerald">
                      {formatBRL(ch.contribution_margin)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                          ch.contribution_margin_pct >= 40
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {formatPct(ch.contribution_margin_pct)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {hasLoss ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3 w-3" />
                          {ch.loss_making_orders_count} (
                          {formatPct(ch.loss_making_orders_pct)})
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">0</span>
                      )}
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