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
import { ExecutiveTab } from "./tabs/ExecutiveTab";
import { FinanceTab } from "./tabs/FinanceTab";
import { MenuTab } from "./tabs/MenuTab";
import { OperationsTab } from "./tabs/OperationsTab";
import { formatBRL, formatShortDate } from "./utils/format";

type TabId = "executive" | "finance" | "menu" | "operations" | "geomarketing";

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: "executive", label: "Visão Executiva", icon: BarChart3 },
  { id: "finance", label: "Finanças & Canais", icon: DollarSign },
  { id: "menu", label: "Cardápio & Cross-Sell", icon: ChefHat },
  { id: "operations", label: "Operação", icon: Clock },
  { id: "geomarketing", label: "Geomarketing", icon: MapPin },
];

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

  const { metadata, executive, finance, menu, operations } = data;

  return (
    <div className="min-h-screen bg-lume-surface pb-12">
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
                  {formatShortDate(metadata.period_end)} (
                  {metadata.total_orders.toLocaleString("pt-BR")} pedidos)
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <TrendingUp className="h-3.5 w-3.5" />+
              {formatBRL(executive.recoverable_monthly_profit_brl)}/mês mapeados
            </span>
          </div>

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

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {activeTab === "executive" && (
          <ExecutiveTab metadata={metadata} executive={executive} />
        )}

        {activeTab === "finance" && <FinanceTab finance={finance} />}

        {activeTab === "menu" && <MenuTab menu={menu} />}

        {activeTab === "operations" && (
          <OperationsTab operations={operations} />
        )}

        {activeTab === "geomarketing" && (
          <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-lume-navy">
              Módulo em construção: Geomarketing (Leaflet)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Mapa interativo de Taubaté com as 3 lentes (Receita, Oceano Azul e
              Logística) entra no próximo PR.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}