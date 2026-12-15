import { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { ExecutiveTrendChart } from "../components/charts/ExecutiveTrendChart";
import type {
  DashboardMetadata,
  ExecutiveInsight,
  ExecutiveSection,
  KpiMetric,
  PillarType,
  SeverityLevel,
} from "../types/dashboard";
import {
  formatBRL,
  formatBRLApprox,
  formatBRLCompact,
  formatDelta,
  formatKpiValue,
  formatPct,
} from "../utils/format";

interface ExecutiveTabProps {
  metadata: DashboardMetadata;
  executive: ExecutiveSection;
}

const PILLAR_LABELS: Record<PillarType, string> = {
  finance: "Finanças",
  menu: "Cardápio",
  operations: "Operação",
  geomarketing: "Geomarketing",
};

const LEVEL_LABELS: Record<SeverityLevel, string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

const URGENCY_BADGE: Record<SeverityLevel, string> = {
  high: "bg-rose-50 text-rose-700 border-rose-200",
  medium: "bg-amber-50 text-amber-800 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

const IMPACT_BADGE: Record<SeverityLevel, string> = {
  high: "bg-emerald-50 text-emerald-800 border-emerald-200",
  medium: "bg-blue-50 text-lume-navy border-blue-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_BADGE: Record<KpiMetric["status"], string> = {
  positive: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

const BORDER_ACCENT: Record<SeverityLevel, string> = {
  high: "border-l-rose-600",
  medium: "border-l-amber-500",
  low: "border-l-emerald-600",
};

function getDeltaBadgeClass(kpi: KpiMetric): string {
  if (kpi.delta_value === null || Math.abs(kpi.delta_value) < 0.005) {
    return STATUS_BADGE.neutral;
  }
  const favorable = kpi.higher_is_better
    ? kpi.delta_value > 0
    : kpi.delta_value < 0;
  if (favorable) return STATUS_BADGE.positive;
  return kpi.status === "critical" ? STATUS_BADGE.critical : STATUS_BADGE.warning;
}

export function ExecutiveTab({ metadata, executive }: ExecutiveTabProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  function toggleMethod(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-6">
      {/* BANNER DE IMPACTO ARREDONDADO */}
      <section className="rounded-2xl bg-lume-navy p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wider text-blue-200 uppercase">
            Diagnóstico Comercial • {metadata.days} dias analisados
          </p>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-100">
            Faixa estimada:{" "}
            {formatBRLCompact(executive.recoverable_monthly_conservative_brl)} –{" "}
            {formatBRLCompact(executive.recoverable_monthly_optimistic_brl)}/mês
          </span>
        </div>

        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {formatBRLApprox(executive.recoverable_monthly_contribution_brl)}
              <span className="text-base font-normal text-blue-200">
                {" "}
                / mês em margem de contribuição recuperável
              </span>
            </h2>
            <p className="mt-1.5 text-sm font-semibold text-emerald-300">
              +{formatPct(executive.recoverable_uplift_pct)} sobre a margem
              mensal atual •{" "}
              {formatBRLApprox(executive.recoverable_annual_contribution_brl)}
              /ano
            </p>
            <p className="mt-1 max-w-3xl text-xs text-blue-100 sm:text-sm">
              Base: margem de contribuição (após CMV, comissões, taxas, cupons,
              embalagem e entrega — antes de folha, aluguel e custos fixos).
            </p>
          </div>
        </div>
      </section>

      {/* GRADE DE KPIS */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {executive.kpis.map((kpi) => (
          <article
            key={kpi.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <span className="text-xs font-medium text-slate-500">
              {kpi.label}
            </span>
            <div className="mt-2">
              <p className="text-lg font-bold text-slate-900 sm:text-xl">
                {formatKpiValue(kpi.value, kpi.unit)}
              </p>
              {kpi.delta_value !== null && (
                <span
                  className={`mt-1.5 inline-block rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${getDeltaBadgeClass(kpi)}`}
                >
                  {formatDelta(kpi.delta_value, kpi.delta_unit)} vs. 30d ant.
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              {kpi.helper_text}
            </p>
          </article>
        ))}
      </section>

      {/* SÉRIE DIÁRIA + FORECAST + EVENTOS */}
      <ExecutiveTrendChart
        series={executive.daily_series}
        forecastSummary={executive.forecast_summary}
        events={executive.chart_events}
      />

      {/* PLANO DE AÇÃO PRIORIZADO COM PREMISSAS */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Principais alavancas de ganho (ordenado por impacto base)
          </h3>
          <span className="text-xs text-slate-500">
            Clique em “Como calculamos” para abrir premissas e faixas de cenário
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {executive.insights.map((insight: ExecutiveInsight) => {
            const isOpen = Boolean(expandedIds[insight.id]);
            const hasSplit =
              insight.proven_monthly_impact_brl > 0 &&
              insight.hypothesis_monthly_impact_brl > 0;

            return (
              <article
                key={insight.id}
                className={`flex flex-col justify-between rounded-xl border border-slate-200 border-l-4 bg-white p-4 shadow-2xs ${BORDER_ACCENT[insight.urgency]}`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-lume-graphite uppercase">
                        {PILLAR_LABELS[insight.pillar]}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${URGENCY_BADGE[insight.urgency]}`}
                      >
                        Urgência: {LEVEL_LABELS[insight.urgency]}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${IMPACT_BADGE[insight.impact_level]}`}
                      >
                        Impacto: {LEVEL_LABELS[insight.impact_level]}
                      </span>
                    </div>

                    <span className="text-sm font-bold text-lume-emerald">
                      {formatBRLApprox(insight.estimated_monthly_impact_brl)}
                      /mês
                    </span>
                  </div>

                  <h4 className="mt-2.5 text-base font-semibold text-slate-900">
                    {insight.title}
                  </h4>
                  <p className="mt-1 text-sm text-slate-600">
                    {insight.summary}
                  </p>

                  {hasSplit && (
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-800">
                        Comprovado:{" "}
                        <strong>
                          {formatBRL(insight.proven_monthly_impact_brl)}/mês
                        </strong>
                      </span>
                      <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 font-medium text-lume-navy">
                        Potencial (hipótese):{" "}
                        <strong>
                          +{formatBRL(insight.hypothesis_monthly_impact_brl)}
                          /mês
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <span className="font-semibold text-lume-navy">
                      Ação recomendada:{" "}
                    </span>
                    {insight.recommended_action}
                  </div>

                  <div className="border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => toggleMethod(insight.id)}
                      className="flex w-full items-center justify-between text-xs font-semibold text-lume-navy hover:underline"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Info className="h-3.5 w-3.5" />
                        Como calculamos (faixa{" "}
                        {formatBRLCompact(insight.scenario_conservative_brl)}–
                        {formatBRLCompact(insight.scenario_optimistic_brl)})
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-600">
                        <p>{insight.methodology}</p>
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                          <div className="rounded bg-white p-1.5 border border-slate-200">
                            <span className="block text-[10px] text-slate-400 uppercase">
                              Conservador
                            </span>
                            <strong className="text-slate-700">
                              {formatBRL(insight.scenario_conservative_brl)}
                            </strong>
                          </div>
                          <div className="rounded bg-blue-50 p-1.5 border border-blue-200">
                            <span className="block text-[10px] text-lume-navy uppercase">
                              Base
                            </span>
                            <strong className="text-lume-navy">
                              {formatBRL(insight.scenario_base_brl)}
                            </strong>
                          </div>
                          <div className="rounded bg-emerald-50 p-1.5 border border-emerald-200">
                            <span className="block text-[10px] text-emerald-700 uppercase">
                              Otimista
                            </span>
                            <strong className="text-emerald-800">
                              {formatBRL(insight.scenario_optimistic_brl)}
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}