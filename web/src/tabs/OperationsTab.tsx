import { useState } from "react";
import {
  AlertTriangle,
  Clock,
  Flame,
  Info,
  Star,
  TrendingUp,
} from "lucide-react";
import { DelayImpactChart } from "../components/charts/DelayImpactChart";
import { OperationsHeatmap } from "../components/charts/OpsHeatmapChart";
import type { OperationsSection } from "../types/dashboard";
import {
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "../utils/format";

interface OperationsTabProps {
  operations: OperationsSection;
}

export function OperationsTab({ operations }: OperationsTabProps) {
  const [showBasisNote, setShowBasisNote] = useState(false);

  const peakVsOffpeakRatio =
    operations.offpeak_cancel_rate_pct > 0
      ? operations.peak_cancel_rate_pct / operations.offpeak_cancel_rate_pct
      : 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO OPERACIONAL */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
            <Flame className="h-3.5 w-3.5" />
            Cozinha & Pico • 90 dias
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

        <h2 className="mt-2.5 text-lg leading-snug font-bold tracking-tight sm:text-xl">
          {operations.over_60m_orders.toLocaleString("pt-BR")} pedidos passaram
          de 60 min — cancelamento salta para{" "}
          <span className="text-rose-300">
            {formatPct(operations.over_60m_cancel_rate_pct)}
          </span>{" "}
          e a nota cai para{" "}
          <span className="text-amber-300">
            {formatNum(operations.over_60m_avg_rating, 2)}
          </span>
          .
        </h2>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-blue-100">
            <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>
              Margem recuperável no pico:{" "}
              <strong className="text-emerald-300">
                +{formatBRLCompact(operations.recoverable_monthly_contribution_brl)}
                /mês
              </strong>
            </span>
          </span>
          <span className="text-[11px] text-blue-200">
            Cancelados (90d):{" "}
            <strong className="text-white">
              {formatBRLCompact(operations.total_canceled_revenue_90d_brl)}
            </strong>
          </span>
        </div>

        {showBasisNote && (
          <div className="mt-3 rounded-2xl bg-black/20 p-3 text-xs leading-relaxed text-blue-100">
            Reconciliação de perdas (90 dias):{" "}
            <strong>
              {formatBRLCompact(operations.total_canceled_revenue_90d_brl)}
            </strong>{" "}
            cancelados no total, sendo{" "}
            <strong>
              {formatBRLCompact(operations.peak_canceled_revenue_90d_brl)}
            </strong>{" "}
            no pico (sex/sáb 20h–21h) e{" "}
            <strong>
              {formatBRLCompact(operations.over_60m_canceled_revenue_90d_brl)}
            </strong>{" "}
            na faixa acima de 60 min.
          </div>
        )}
      </section>

      {/* 2. GRADE 2x2 DE KPIS OPERACIONAIS */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-lume-navy" />
            Preparo médio geral
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatMin(operations.avg_prep_min)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            10% mais lentos: {formatMin(operations.p90_prep_min)}
          </p>
        </article>

        <article className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-700">
            <Flame className="h-3.5 w-3.5 text-rose-600" />
            Preparo no pico
          </div>
          <p className="mt-1 text-xl font-bold text-rose-700">
            {formatMin(operations.peak_avg_prep_min)}
          </p>
          <p className="mt-1 text-[11px] text-rose-700/80">
            Sex e sáb entre 20h e 21h59
          </p>
        </article>

        <article className="rounded-2xl border border-rose-200/80 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
            Cancelamento no pico
          </div>
          <p className="mt-1 text-xl font-bold text-rose-700">
            {formatPct(operations.peak_cancel_rate_pct)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {formatNum(peakVsOffpeakRatio, 1)}× maior que fora do pico (
            {formatPct(operations.offpeak_cancel_rate_pct)})
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Star className="h-3.5 w-3.5 text-amber-500" />
            Avaliação média
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatNum(operations.avg_rating, 2)}{" "}
            <span className="text-xs font-medium text-slate-400">/ 5</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Acima de 60 min:{" "}
            <strong className="text-rose-700">
              {formatNum(operations.over_60m_avg_rating, 2)}
            </strong>
          </p>
        </article>
      </section>

      {/* 3. MAPA DE CALOR DIA x HORA */}
      <OperationsHeatmap cells={operations.heatmap} />

      {/* 4. IMPACTO DO TEMPO TOTAL NO CANCELAMENTO E NOTA */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-2">
          <h3 className="text-sm font-bold text-slate-900">
            Impacto do tempo total no cancelamento e na nota
          </h3>
          <p className="text-xs text-slate-500">
            Acima de 45 minutos totais, a taxa de cancelamento dispara e a
            reputação cai.
          </p>
        </div>
        <DelayImpactChart buckets={operations.delay_impact} />
      </section>

      {/* 5. ITENS QUE MAIS TRAVAM A COZINHA NO PICO */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            Itens que mais travam a cozinha no pico
          </h3>
          <p className="text-xs text-slate-500">
            Participação de cada item nos pedidos de sexta e sábado cujo preparo
            passou de 22 minutos.
          </p>
        </div>

        <div className="space-y-3">
          {operations.bottleneck_items.map((item) => (
            <div
              key={item.item_id}
              className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                  {item.name}
                </h4>
                <span className="shrink-0 text-xs font-extrabold text-rose-700">
                  {formatPct(item.share_of_delayed_orders_pct)} dos atrasos
                </span>
              </div>

              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-rose-600"
                  style={{
                    width: `${Math.min(100, item.share_of_delayed_orders_pct)}%`,
                  }}
                />
              </div>

              <p className="mt-1.5 text-[11px] text-slate-500">
                Tempo base: <strong className="text-slate-700">{formatMin(item.prep_time_min)}</strong> •{" "}
                {item.peak_orders.toLocaleString("pt-BR")} pedidos no pico
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}