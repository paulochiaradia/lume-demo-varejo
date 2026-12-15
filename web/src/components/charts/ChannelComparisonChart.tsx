import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { ChannelPerformance } from "../../types/dashboard";
import { formatBRL, formatBRLCompact, formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface ChannelComparisonChartProps {
  channels: ChannelPerformance[];
}

export function ChannelComparisonChart({
  channels,
}: ChannelComparisonChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const labels = channels.map((c) => c.label);

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (rawParams: unknown) => {
          const items = Array.isArray(rawParams) ? rawParams : [];
          const first = items[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex;
          if (idx === undefined || !channels[idx]) return "";

          const ch = channels[idx];
          return [
            `<div style="margin-bottom:4px"><strong>${ch.label}</strong> (${ch.orders.toLocaleString("pt-BR")} pedidos)</div>`,
            `<div>Faturamento: <strong>${formatBRL(ch.gross_revenue)}</strong> (${formatPct(ch.revenue_share_pct)})</div>`,
            `<div>Margem de Contribuição: <strong style="color:#34d399">${formatBRL(ch.contribution_margin)}</strong></div>`,
            `<div>Margem (%): <strong style="color:#fbbf24">${formatPct(ch.contribution_margin_pct)}</strong></div>`,
            `<div>Contribuição/Pedido: <strong>${formatBRL(ch.contribution_per_order)}</strong></div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: "#475569", fontSize: 12 },
      },
      grid: {
        top: 40,
        left: 8,
        right: 12,
        bottom: 16,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: { color: "#475569", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
          axisLabel: {
            color: "#64748b",
            fontSize: 11,
            formatter: (val: number) => formatBRLCompact(val),
          },
        },
        {
          type: "value",
          max: 70,
          splitLine: { show: false },
          axisLabel: {
            color: "#d97706",
            fontSize: 11,
            formatter: "{value}%",
          },
        },
      ],
      series: [
        {
          name: "Faturamento Bruto",
          type: "bar",
          barMaxWidth: 34,
          itemStyle: { color: "#004080", borderRadius: [4, 4, 0, 0] },
          data: channels.map((c) => c.gross_revenue),
        },
        {
          name: "Margem de Contribuição",
          type: "bar",
          barMaxWidth: 34,
          itemStyle: { color: "#059669", borderRadius: [4, 4, 0, 0] },
          data: channels.map((c) => c.contribution_margin),
        },
        {
          name: "Margem (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          lineStyle: { color: "#d97706", width: 2.5 },
          itemStyle: { color: "#d97706" },
          label: {
            show: true,
            position: "top",
            color: "#b45309",
            fontWeight: 700,
            fontSize: 11,
            formatter: (params: unknown) => {
              const val = Number((params as { value?: unknown }).value ?? 0);
              return formatPct(val, 1);
            },
          },
          data: channels.map((c) => c.contribution_margin_pct),
        },
      ],
    };
  }, [channels]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Faturamento vs. Margem de Contribuição por Canal
        </h3>
        <p className="text-xs text-slate-500">
          O volume do marketplace mascara a diferença de contribuição frente ao WhatsApp próprio e balcão.
        </p>
      </div>
      <EChartBox option={option} className="h-80 w-full" />
    </section>
  );
}