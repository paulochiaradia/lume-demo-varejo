import { useState } from "react";
import {
  BarChart3,
  ChefHat,
  Clock,
  DollarSign,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { useDashboardData } from "./hooks/useDashboardData";
import type {
  ExecutiveInsight,
  KpiMetric,
  PillarType,
} from "./types/dashboard";
import {
  formatBRL,
  formatKpiValue,
  formatShortDate,
} from "./utils/format";

type TabId = "executive" | "finance" | "menu" | "operations" | "geomarketing";

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: "executive", label: "Visão Executiva", icon: BarChart3 },
  { id: "finance", label: "Finanças & Canais", icon: DollarSign },
  { id: "menu", label: "Cardápio & Cross-Sell", icon: ChefHat },
  { id: "operations", label: "Operação", icon: Clock },
  { id: "geomarketing", label: "Geomarketing", icon: MapPin },
];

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

export default function App() {
  const { data, loading, error } = useDashboardData();
  const [activeTab, setActiveTab] = useState<TabId>("executive");

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-lume-navy" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Carregando inteligência comercial...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-semibold text-rose-700">
            Não foi possível carregar o painel
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error ?? "Arquivo dashboard.json indisponível."}
          </p>
        </div>
      </div>
    );
  }

  const { metadata, executive } = data;

  return (
    <div className="min-h-screen bg-lume-surface pb-12">
      {/* HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-lume-navy text-sm font-bold tracking-tight text-white">
                LU
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold tracking-wide text-lume-navy uppercase">
                    Lume
                  </span>
                  <span className="text-slate-300">|</span>
                  <h1 className="text-sm font-semibold text-slate-900 sm:text-base">
                    {metadata.brand_name}
                  </h1>
                </div>
                <p className="text-xs text-slate-500">
                  {metadata.city}/{metadata.state} •{" "}
                  {formatShortDate(metadata.period_start)} a{" "}
                  {formatShortDate(metadata.period_end)} ({metadata.total_orders.toLocaleString("pt-BR")} pedidos)
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <TrendingUp className="h-3.5 w-3.5" />
              +{formatBRL(executive.recoverable_monthly_profit_brl)}/mês mapeados
            </span>
          </div>

          {/* NAVEGAÇÃO POR ABAS (SCROLL HORIZONTAL NO MOBILE) */}
          <nav
            aria-label="Seções do painel"
            className="mt-3 -mb-3 flex gap-1 overflow-x-auto pb-0.5"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                    isActive
                      ? "border-lume-navy text-lume-navy"
                      : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {activeTab === "executive" ? (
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
                    Soma das alavancas priorizadas em canais de venda,
                    geomarketing, operação de pico e oferta de adicionais.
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
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {kpi.label}
                    </span>
                  </div>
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
                    <p className="mt-1 text-sm text-slate-600">
                      {insight.summary}
                    </p>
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
        ) : (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-lume-navy">
              Módulo em construção:{" "}
              {TABS.find((t) => t.id === activeTab)?.label}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Os dados desta aba já estão carregados no payload e receberão os
              gráficos interativos (ECharts / Leaflet) no próximo PR.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}