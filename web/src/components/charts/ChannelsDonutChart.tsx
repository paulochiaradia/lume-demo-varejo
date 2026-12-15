import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { ChannelPerformance } from "../../types/dashboard";
import { formatBRL, formatBRLCompact, formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface ChannelsDonutChartProps {
  channels: ChannelPerformance[];
}

const CHANNEL_STYLE: Record<
  string,
  { color: string; dotClass: string; shortLabel: string }
> = {
  ifood: {
    color: "#f59e0b",
    dotClass: "bg-amber-500",
    shortLabel: "iFood",
  },
  whatsapp_proprio: {
    color: "#059669",
    dotClass: "bg-emerald-600",
    shortLabel: "WhatsApp",
  },
  balcao_salao: {
    color: "#004080",
    dotClass: "bg-lume-navy",
    shortLabel: "Balcão",
  },
};

export function ChannelsDonutChart({ channels }: ChannelsDonutChartProps) {
  const totalRevenue = useMemo(
    () => channels.reduce((sum, ch) => sum + ch.gross_revenue, 0),
    [channels]
  );

  const totalOrders = useMemo(
    () => channels.reduce((sum, ch) => sum + ch.orders, 0),
    [channels]
  );

  const ifoodCh = channels.find((c) => c.channel_id === "ifood");
  const whatsappCh = channels.find((c) => c.channel_id === "whatsapp_proprio");
  const migrationGainPerOrder =
    ifoodCh && whatsappCh
      ? Math.max(
          0,
          whatsappCh.contribution_per_order - ifoodCh.contribution_per_order
        )
      : 0;

  const option = useMemo<EChartsOption>(() => {
    const opt: EChartsOption = {
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (rawParam: unknown) => {
          const idx = (rawParam as { dataIndex?: number }).dataIndex;
          if (idx === undefined || !channels[idx]) return "";
          const ch = channels[idx];
          return [
            `<div style="margin-bottom:4px"><strong>${ch.label}</strong></div>`,
            `<div>Receita (90d): <strong>${formatBRLCompact(ch.gross_revenue)}</strong> (${formatPct(ch.revenue_share_pct)})</div>`,
            `<div>Pedidos: <strong>${ch.orders.toLocaleString("pt-BR")}</strong></div>`,
            `<div>Sobra por pedido: <strong style="color:#34d399">${formatBRL(ch.contribution_per_order)}</strong></div>`,
            `<div>Margem: <strong style="color:#fbbf24">${formatPct(ch.contribution_margin_pct)}</strong></div>`,
          ].join("");
        },
      },
      series: [
        {
          name: "Canais de Venda",
          type: "pie",
          radius: ["60%", "86%"],
          center: ["50%", "50%"],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 7,
            borderColor: "#ffffff",
            borderWidth: 3,
          },
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 4,
          },
          data: channels.map((ch) => ({
            name: CHANNEL_STYLE[ch.channel_id]?.shortLabel ?? ch.label,
            value: ch.gross_revenue,
            itemStyle: {
              color: CHANNEL_STYLE[ch.channel_id]?.color ?? "#64748b",
            },
          })),
        },
      ],
    };
    return opt;
  }, [channels]);

  return (
    <div>
      {/* DESTAQUE CALCULADO DO JSON */}
      {migrationGainPerOrder > 0 && (
        <div className="mb-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
          Cada pedido que migra do iFood para o WhatsApp deixa{" "}
          <strong className="text-emerald-700">
            +{formatBRL(migrationGainPerOrder)} a mais
          </strong>{" "}
          no caixa.
        </div>
      )}

      {/* ROSCA COM RESUMO CENTRAL */}
      <div className="relative mx-auto h-44 w-full max-w-[240px]">
        <EChartBox option={option} className="h-44 w-full" />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-slate-400">
            Receita (90d)
          </span>
          <strong className="text-base font-extrabold text-slate-900">
            {formatBRLCompact(totalRevenue)}
          </strong>
          <span className="text-[11px] text-slate-500">
            {totalOrders.toLocaleString("pt-BR")} pedidos
          </span>
        </div>
      </div>

      {/* CARTÕES ROTULADOS POR CANAL */}
      <div className="mt-3 space-y-2">
        {channels.map((ch) => {
          const style = CHANNEL_STYLE[ch.channel_id] ?? {
            dotClass: "bg-slate-400",
            shortLabel: ch.label,
          };
          return (
            <div
              key={ch.channel_id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dotClass}`}
                />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-bold text-slate-900">
                      {style.shortLabel}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {formatPct(ch.revenue_share_pct, 0)} da receita
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-lume-emerald">
                    sobra {formatBRL(ch.contribution_per_order)}/pedido
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                  ch.contribution_margin_pct >= 40
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                margem {formatPct(ch.contribution_margin_pct)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}