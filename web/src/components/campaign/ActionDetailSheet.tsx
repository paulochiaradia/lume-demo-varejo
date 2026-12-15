import {
  Eye,
  FlaskConical,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Printer,
  Share2,
  ShoppingBag,
  Store,
  UserPlus,
  X,
} from "lucide-react";
import type { SocialActionMetric } from "../../types/dashboard";
import {
  buildActionShareReport,
  formatReturnPerRealSentence,
} from "../../utils/campaignFormulas";
import {
  formatBRL,
  formatDayMonth,
  formatNum,
  formatPct,
} from "../../utils/format";

interface ActionDetailSheetProps {
  action: SocialActionMetric | null;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function ActionDetailSheet({
  action,
  onClose,
  onToast,
}: ActionDetailSheetProps) {
  if (!action) return null;

  const clickRate =
    action.impressions > 0 ? (action.clicks / action.impressions) * 100 : 0;
  const chatRate =
    action.clicks > 0 ? (action.whatsapp_chats / action.clicks) * 100 : 0;
  const closeRate =
    action.whatsapp_chats > 0
      ? (action.tracked_orders / action.whatsapp_chats) * 100
      : 0;

  const funnelSteps = [
    {
      label: "Alcance",
      value: action.impressions.toLocaleString("pt-BR"),
      sub: "pessoas alcançadas",
      owner: "Influenciador" as const,
      icon: Eye,
      widthPct: 100,
    },
    {
      label: "Cliques no link",
      value: action.clicks.toLocaleString("pt-BR"),
      sub: `${formatPct(clickRate)} • CPC ${formatBRL(action.cpc_brl)}`,
      owner: "Influenciador" as const,
      icon: MousePointerClick,
      widthPct: 74,
    },
    {
      label: "Conversas no WhatsApp",
      value: action.whatsapp_chats.toLocaleString("pt-BR"),
      sub: `${formatPct(chatRate)} dos cliques`,
      owner: "Restaurante" as const,
      icon: MessageCircle,
      widthPct: 50,
    },
    {
      label: "Pedidos fechados",
      value: action.tracked_orders.toLocaleString("pt-BR"),
      sub: `${formatPct(closeRate)} das conversas`,
      owner: "Restaurante" as const,
      icon: ShoppingBag,
      widthPct: 32,
    },
  ];

  async function handleShare() {
    if (!action) return;
    const text = buildActionShareReport(action);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Relatório da ação — ${action.title}`,
          text,
        });
        return;
      } catch {
        // Fallback para copiar caso o usuário cancele ou o navegador bloqueie
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onToast("Copiado!");
    } catch {
      onToast("Não foi possível copiar.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-sheet-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* PUXADOR MOBILE */}
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden no-print" />

        {/* CABEÇALHO */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              <FlaskConical className="h-3 w-3 text-lume-navy" />
              Exemplo ilustrativo • dados simulados
            </span>
            <h3
              id="action-sheet-title"
              className="mt-1.5 text-base font-bold text-slate-900"
            >
              {action.title}
            </h3>
            <p className="text-xs text-slate-500">
              {action.weekday_label}, {formatDayMonth(action.date)} •{" "}
              {action.format_label} • {action.neighborhood}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="no-print flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* FRASE DE ROI APÓS CUPOM */}
        <div
          className={`mt-3.5 rounded-2xl border p-3.5 text-xs ${
            action.roi_multiple >= 3
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
              : action.roi_multiple >= 1
                ? "border-blue-200 bg-blue-50/70 text-slate-900"
                : "border-rose-200 bg-rose-50/70 text-rose-950"
          }`}
        >
          <p className="font-bold">
            {formatReturnPerRealSentence(
              action.roi_multiple,
              action.coupon_discount_pct
            )}
          </p>
          <p className="mt-1 text-[11px] opacity-85">
            Investido: <strong>{formatBRL(action.spend_brl)}</strong> • Margem
            após cupom:{" "}
            <strong>{formatBRL(action.contribution_generated_brl)}</strong>{" "}
            (cupom {action.coupon_code}: -
            {formatBRL(action.coupon_discount_total_brl)}) • Líquido:{" "}
            <strong>
              {action.net_profit_brl >= 0 ? "+" : ""}
              {formatBRL(action.net_profit_brl)}
            </strong>
          </p>
        </div>

        {/* FUNIL DE 4 ETAPAS COM RESPONSÁVEL */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <h4 className="font-bold text-slate-900">
              Funil da ação e responsabilidade
            </h4>
            <div className="flex items-center gap-2 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Megaphone className="h-3 w-3 text-lume-navy" />
                Influenciador
              </span>
              <span className="inline-flex items-center gap-1">
                <Store className="h-3 w-3 text-emerald-700" />
                Restaurante
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {funnelSteps.map((step) => {
              const StepIcon = step.icon;
              const isInfluencer = step.owner === "Influenciador";
              return (
                <div
                  key={step.label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <StepIcon className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-semibold text-slate-800">
                        {step.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isInfluencer
                            ? "bg-blue-50 text-lume-navy"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {isInfluencer ? (
                          <Megaphone className="h-2.5 w-2.5" />
                        ) : (
                          <Store className="h-2.5 w-2.5" />
                        )}
                        {step.owner}
                      </span>
                      <strong className="text-slate-900">{step.value}</strong>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          isInfluencer ? "bg-lume-navy" : "bg-emerald-600"
                        }`}
                        style={{ width: `${step.widthPct}%` }}
                      />
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      {step.sub}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* KPIS DE AQUISIÇÃO E RECOMPRA */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
              <UserPlus className="h-3 w-3 text-lume-navy" />
              Clientes novos
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {action.new_customers}
            </strong>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
            <span className="block text-[10px] text-slate-500">
              Custo / cliente novo
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {formatBRL(action.cost_per_new_customer_brl)}
            </strong>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-emerald-50/70 p-2.5">
            <span className="block text-[10px] text-emerald-800">
              Recompra em 30d
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-emerald-700">
              {formatPct(action.repeat_30d_rate_pct)}
            </strong>
            <span className="block text-[10px] text-emerald-700/80">
              ({action.repeat_30d_customers} clientes)
            </span>
          </div>
        </div>

        {/* LEITURA / INDÍCIO */}
        <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
          <span className="font-bold text-slate-900">Leitura e recomendação: </span>
          {action.takeaway}
        </div>

        {/* COMPARTILHAR RELATÓRIO DA AÇÃO */}
        <div className="no-print mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-lume-navy px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-lume-navy-dark"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartilhar relatório
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Salvar PDF
          </button>
        </div>

        <p className="mt-2.5 text-center text-[10px] text-slate-400">
          Margem bruta antes do cupom: {formatBRL(action.gross_contribution_before_coupon_brl)} •
          Múltiplo após cupom: {formatNum(action.roi_multiple, 2)}×
        </p>
      </div>
    </div>
  );
}