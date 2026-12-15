import {
  AlertTriangle,
  Clock,
  Flame,
  Lightbulb,
  Store,
  Tag,
  X,
} from "lucide-react";
import type { MenuItemMetric } from "../../types/dashboard";
import { QUADRANT_META } from "../../utils/menuFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatPct,
} from "../../utils/format";

interface MenuItemDetailSheetProps {
  item: MenuItemMetric | null;
  onClose: () => void;
}

export function MenuItemDetailSheet({
  item,
  onClose,
}: MenuItemDetailSheetProps) {
  if (!item) return null;

  const meta = QUADRANT_META[item.quadrant];
  const ifoodMarginDrop = Math.max(0, item.margin_pct - item.ifood_margin_pct);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-item-sheet-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* PUXADOR MOBILE */}
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        {/* CABEÇALHO */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {item.category}
              </span>
            </div>
            <h3
              id="menu-item-sheet-title"
              className="mt-1.5 text-base font-bold text-slate-900"
            >
              {item.name}
            </h3>
            <p className="text-xs text-slate-500">{meta.shortDesc}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do item"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ALERTA DE GARGALO NA COZINHA / TAG OPERACIONAL */}
        {(item.is_prep_bottleneck || item.operational_tag) && (
          <div
            className={`mt-3.5 flex items-start gap-2 rounded-2xl border p-3 text-xs ${
              item.is_prep_bottleneck
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            {item.is_prep_bottleneck ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            )}
            <div>
              <strong className="block font-bold">
                {item.operational_tag ?? "Gargalo de preparo no horário de pico"}
              </strong>
              {item.is_prep_bottleneck && (
                <span className="text-[11px] opacity-90">
                  Tempo base de {formatMin(item.prep_time_min)} pressiona a fila
                  de sexta e sábado.
                </span>
              )}
            </div>
          </div>
        )}

        {/* RESULTADO EM 90 DIAS */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
            <span className="block text-[10px] text-slate-500">
              Vendas (90d)
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {item.units_sold.toLocaleString("pt-BR")} un.
            </strong>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
            <span className="block text-[10px] text-slate-500">
              Receita (90d)
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {formatBRLCompact(item.revenue)}
            </strong>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
            <span className="block text-[10px] text-emerald-800">
              Lucro total (90d)
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-emerald-800">
              {formatBRLCompact(item.total_contribution)}
            </strong>
          </div>
        </div>

        {/* COMPARAÇÃO DE PREÇO E MARGEM: BALCÃO/WHATSAPP VS IFOOD */}
        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
              <Store className="h-3.5 w-3.5 text-lume-navy" />
              Preço, custo (CMV) e margem por canal
            </span>
            <span className="text-[11px] text-slate-500">
              CMV: <strong className="text-slate-800">{formatBRL(item.cmv)}</strong>
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-emerald-200/80 bg-white p-2.5">
              <span className="block text-[11px] font-medium text-slate-500">
                WhatsApp / Balcão
              </span>
              <strong className="mt-0.5 block text-base font-extrabold text-slate-900">
                {formatBRL(item.price_balcao)}
              </strong>
              <span className="mt-1 inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                margem {formatPct(item.margin_pct)}
              </span>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-white p-2.5">
              <span className="block text-[11px] font-medium text-slate-500">
                iFood
              </span>
              <strong className="mt-0.5 block text-base font-extrabold text-slate-900">
                {formatBRL(item.price_ifood)}
              </strong>
              <span
                className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  item.ifood_margin_pct < 25
                    ? "bg-rose-50 text-rose-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                margem {formatPct(item.ifood_margin_pct)}
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] text-slate-600">
            Sobra média ponderada:{" "}
            <strong className="text-emerald-700">
              {formatBRL(item.unit_contribution_margin)}/unidade
            </strong>
            {ifoodMarginDrop > 0 && (
              <span>
                {" "}
                • queda de {formatPct(ifoodMarginDrop)} na margem no iFood por
                comissões e cupons.
              </span>
            )}
          </p>
        </div>

        {/* EFICIÊNCIA NA COZINHA */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <Clock className="h-4 w-4 shrink-0 text-lume-navy" />
            <div>
              <span className="block text-[10px] text-slate-500">
                Tempo base de preparo
              </span>
              <strong className="text-sm text-slate-900">
                {formatMin(item.prep_time_min)}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <Flame className="h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="block text-[10px] text-slate-500">
                Sobra por minuto na chapa
              </span>
              <strong className="text-sm text-emerald-700">
                {formatBRL(item.contribution_per_prep_min)}/min
              </strong>
            </div>
          </div>
        </div>

        {/* AÇÃO RECOMENDADA */}
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-blue-200/80 bg-blue-50/60 p-3.5 text-xs text-slate-700">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-lume-navy" />
          <div>
            <strong className="block text-lume-navy">Ação recomendada</strong>
            <p className="mt-0.5 leading-relaxed">{item.recommendation}</p>
          </div>
        </div>
      </div>
    </div>
  );
}