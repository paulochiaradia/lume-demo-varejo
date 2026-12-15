import { ExecutiveTrendChart } from "../components/charts/ExecutiveTrendChart";
import type {
  DashboardMetadata,
  ExecutiveInsight,
  ExecutiveSection,
  KpiMetric,
  PillarType,
} from "../types/dashboard";
import { formatBRL, formatKpiValue } from "../utils/format";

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

const STATUS_BADGE: Record<KpiMetric["status"], string> = {
  positive: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

const SEVERITY_ACCENT: Record<ExecutiveInsight["severity"], string> = {
  high: "border-l-rose-600",
  medium: "border-l-amber-500",
  low: "border-l-emerald-600",
};

export function ExecutiveTab({ metadata, executive }: ExecutiveTabProps) {
  return (
    <div className="space-y-6">
      {/* BANNER DE IMPACTO */}
      <section className="rounded-2xl bg-lume-navy p-5 text-white shadow-sm sm:p-6">
        <p className="text-xs font-semibold tracking-wider text-blue-200 uppercase">
          Diagnóstico Comercial • {metadata.days} dias analisados
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {formatBRL(executive.recoverable_monthly_profit_brl)}
              <span className="text-base font-normal text-blue-200">
                {" "}
                / mês em lucro recuperável
              </span>
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-blue-100">
              Soma das alavancas priorizadas em canais de venda, geomarketing,
              operação de pico e oferta de adicionais.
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
              {kpi.delta_pct !== null && (
                <span
                  className={`mt-1.5 inline-block rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[kpi.status]}`}
                >
                  {kpi.delta_pct > 0 ? "+" : ""}
                  {kpi.delta_pct.toFixed(1).replace(".", ",")}% vs. 30d ant.
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-slate-500">
              {kpi.helper_text}
            </p>
          </article>
        ))}
      </section>

      {/* SÉRIE DIÁRIA + FORECAST */}
      <ExecutiveTrendChart series={executive.daily_series} />

      {/* PLANO DE AÇÃO PRIORIZADO */}
      <section>
        <h3 className="mb-3 text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Principais oportunidades detectadas
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {executive.insights.map((insight) => (
            <article
              key={insight.id}
              className={`rounded-xl border border-slate-200 border-l-4 bg-white p-4 shadow-2xs ${SEVERITY_ACCENT[insight.severity]}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-lume-graphite uppercase">
                  {PILLAR_LABELS[insight.pillar]}
                </span>
                <span className="text-sm font-bold text-lume-emerald">
                  +{formatBRL(insight.estimated_monthly_impact_brl)}/mês
                </span>
              </div>
              <h4 className="mt-2 text-base font-semibold text-slate-900">
                {insight.title}
              </h4>
              <p className="mt-1 text-sm text-slate-600">{insight.summary}</p>
              <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <span className="font-semibold text-lume-navy">
                  Ação recomendada:{" "}
                </span>
                {insight.recommended_action}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}