import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { DelayImpactBucket } from "../../types/dashboard";
import { formatBRL, formatNum, formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface DelayImpactChartProps {
  buckets: DelayImpactBucket[];
}

export function DelayImpactChart({ buckets }: DelayImpactChartProps) {
  const option = useMemo<EChartsOption>(() => {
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
          if (idx === undefined || !buckets[idx]) return "";

          const b = buckets[idx];
          return [
            `<div style="margin-bottom:4px"><strong>${b.bucket_label}</strong> (${b.orders.toLocaleString("pt-BR")} pedidos)</div>`,
            `<div>Cancelamento: <strong style="color:#fb7185">${formatPct(b.cancel_rate_pct)}</strong></div>`,
            `<div>Avaliação Média: <strong style="color:#93c5fd">${formatNum(b.avg_rating, 2)} / 5</strong></div>`,
            `<div>Receita Cancelada (90d): <strong style="color:#fbbf24">${formatBRL(b.lost_revenue_brl)}</strong></div>`,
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
        data: buckets.map((b) => b.bucket_label),
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: { color: "#475569", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "Cancel. (%)",
          nameTextStyle: { color: "#64748b", fontSize: 11 },
          splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
          axisLabel: {
            color: "#64748b",
            fontSize: 11,
            formatter: "{value}%",
          },
        },
        {
          type: "value",
          name: "Nota",
          min: 2.5,
          max: 5.0,
          nameTextStyle: { color: "#004080", fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: "#004080", fontSize: 11 },
        },
      ],
      series: [
        {
          name: "Cancelamento (%)",
          type: "bar",
          barMaxWidth: 38,
          itemStyle: { color: "#e11d48", borderRadius: [4, 4, 0, 0] },
          label: {
            show: true,
            position: "top",
            color: "#be123c",
            fontSize: 11,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const val = Number((params as { value?: unknown }).value ?? 0);
              return formatPct(val, 1);
            },
          },
          data: buckets.map((b) => b.cancel_rate_pct),
        },
        {
          name: "Avaliação Média",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 8,
          lineStyle: { color: "#004080", width: 2.5 },
          itemStyle: { color: "#004080" },
          label: {
            show: true,
            position: "bottom",
            color: "#004080",
            fontSize: 11,
            fontWeight: 700,
            formatter: (params: unknown) => {
              const val = Number((params as { value?: unknown }).value ?? 0);
              return formatNum(val, 2);
            },
          },
          data: buckets.map((b) => b.avg_rating),
        },
      ],
    };
  }, [buckets]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Impacto do Tempo Total no Cancelamento e Nota
        </h3>
        <p className="text-xs text-slate-500">
          Acima de 45 minutos totais, a taxa de cancelamento dispara e a reputação cai.
        </p>
      </div>
      <EChartBox option={option} className="h-80 w-full" />
    </section>
  );
}