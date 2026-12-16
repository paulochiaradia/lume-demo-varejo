import { useState } from "react";
import {
  ChefHat,
  FileDown,
  Flame,
  FlaskConical,
  Home,
  MapPin,
  Megaphone,
  Wallet,
} from "lucide-react";
import { useDashboardData } from "./hooks/useDashboardData";
import { CampaignTab } from "./tabs/CampaignTab";
import { ExecutiveTab } from "./tabs/ExecutiveTab";
import { FinanceTab } from "./tabs/FinanceTab";
import { GeomarketingTab } from "./tabs/GeomarketingTab";
import { MenuTab } from "./tabs/MenuTab";
import { OperationsTab } from "./tabs/OperationsTab";
import { formatShortDate } from "./utils/format";
import { generateDiagnosticPdf } from "./utils/pdfBibleGenerator";
export type TabId =
  | "executive"
  | "campaign"
  | "finance"
  | "menu"
  | "operations"
  | "geomarketing";

interface NavItem {
  id: TabId;
  shortLabel: string;
  desktopLabel: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "executive",
    shortLabel: "Início",
    desktopLabel: "Início",
    icon: Home,
  },
  {
    id: "campaign",
    shortLabel: "Campanha",
    desktopLabel: "Campanhas",
    icon: Megaphone,
  },
  {
    id: "finance",
    shortLabel: "Caixa",
    desktopLabel: "Caixa & Canais",
    icon: Wallet,
  },
  {
    id: "menu",
    shortLabel: "Cardápio",
    desktopLabel: "Cardápio",
    icon: ChefHat,
  },
  {
    id: "operations",
    shortLabel: "Cozinha",
    desktopLabel: "Cozinha & Pico",
    icon: Flame,
  },
  {
    id: "geomarketing",
    shortLabel: "Mapa",
    desktopLabel: "Mapa",
    icon: MapPin,
  },
];

export default function App() {
  const { data, loading, error } = useDashboardData();
  const [activeTab, setActiveTab] = useState<TabId>("executive");

  function handleSelectTab(tab: TabId) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lume-surface px-4">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-lume-navy" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Carregando painel Lume...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lume-surface px-4">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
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

  const {
    metadata,
    executive,
    finance,
    menu,
    operations,
    geomarketing,
    campaign,
  } = data;

  return (
    <div className="min-h-screen bg-lume-surface pb-24 md:pb-12">
      {/* HEADER COMPACTO (ESTILO APP NO MOBILE / BARRA COMPLETA NO DESKTOP) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-2.5 md:px-6 md:py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
  src="/lume-logo.png"
  alt="Logo Lume"
  className="h-8 w-8 shrink-0 object-contain md:h-9 md:w-9"
/>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold tracking-wider text-lume-navy uppercase md:text-sm">
                    Lume
                  </span>
                  <span className="text-slate-300">•</span>
                  <h1 className="truncate text-sm font-semibold text-slate-900 md:text-base">
                    {metadata.brand_name}
                  </h1>
                  {metadata.is_simulated && (
                    <span
                      title="Dados simulados para demonstração"
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 md:px-2.5 md:text-[11px]"
                    >
                      <FlaskConical className="h-3 w-3 text-lume-navy md:h-3.5 md:w-3.5" />
                      <span className="md:hidden">Demo</span>
                      <span className="hidden md:inline">
                        Dados simulados • demonstração
                      </span>
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-500 md:text-xs">
                  {metadata.city}/{metadata.state} •{" "}
                  <span className="md:hidden">
                    {metadata.days} dias ({metadata.total_orders.toLocaleString("pt-BR")} ped.)
                  </span>
                  <span className="hidden md:inline">
                    {formatShortDate(metadata.period_start)} a{" "}
                    {formatShortDate(metadata.period_end)} (
                    {metadata.total_orders.toLocaleString("pt-BR")} pedidos)
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => generateDiagnosticPdf(data, "complete")}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lume-navy px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-lume-navy-dark"
              title="Baixar diagnóstico completo em PDF (inclui recortes para Dono e Influenciador)"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>
          </div>

          {/* NAVEGAÇÃO SUPERIOR APENAS NO DESKTOP */}
          <nav
            aria-label="Seções do painel"
            className="mt-3 -mb-3 hidden gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "border-lume-navy text-lume-navy"
                      : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.desktopLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="mx-auto max-w-6xl px-3.5 pt-4 md:px-6 md:pt-6">
        {activeTab === "executive" && (
          <ExecutiveTab
            metadata={metadata}
            executive={executive}
            finance={finance}
            menu={menu}
            operations={operations}
            campaign={campaign}
            onNavigate={handleSelectTab}
          />
        )}

        {activeTab === "campaign" && <CampaignTab campaign={campaign} />}

        {activeTab === "finance" && <FinanceTab finance={finance} />}

        {activeTab === "menu" && <MenuTab menu={menu} />}

        {activeTab === "operations" && (
          <OperationsTab operations={operations} />
        )}

        {activeTab === "geomarketing" && (
          <GeomarketingTab geomarketing={geomarketing} />
        )}
      </main>

      {/* BOTTOM TAB BAR FIXA NO MOBILE (6 ÍCONES) */}
      <nav
        aria-label="Navegação inferior"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-6 px-1 pt-1.5 pb-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={isActive ? "page" : undefined}
                className="flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-0.5 transition-colors"
              >
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? "bg-lume-navy/12 text-lume-navy"
                      : "text-slate-400"
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    strokeWidth={isActive ? 2.4 : 1.9}
                  />
                </span>
                <span
                  className={`max-w-full truncate text-[10px] leading-none ${
                    isActive
                      ? "font-bold text-lume-navy"
                      : "font-medium text-slate-500"
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}