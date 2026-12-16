import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { DelayImpactBucket } from "../../types/dashboard";
import {
  formatBRLCompact,
  formatNum,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface DelayImpactChartProps {
  buckets: DelayImpactBucket[];
}

function compactBucketLabel(label: string): string {
  return label
    .replace(/Até\s+/i, "Até\n")
    .replace(/\s+a\s+/i, "–")
    .replace(/Acima de\s+/i, "Acima\n")
    .replace(/\s*min/i, "m");
}

export function DelayImpactChart({ buckets }: DelayImpactChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const labels = buckets.map((b) => compactBucketLabel(b.bucket_label));

    const opt: EChartsOption = {
      tooltip: {
        trigger: "axis",
        confine: true,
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
            `<div style="margin-bottom:4px"><strong>${b.bucket_label}</strong></div>`,
            `<div>Pedidos: <strong>${b.orders.toLocaleString("pt-BR")}</strong></div>`,
            `<div>Cancelamento: <strong style="color:#fb7185">${formatPct(b.cancel_rate_pct)}</strong></div>`,
            `<div>Avaliação média: <strong style="color:#93c5fd">${formatNum(b.avg_rating, 2)} / 5</strong></div>`,
            `<div>Receita perdida: <strong>${formatBRLCompact(b.lost_revenue_brl)}</strong></div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 14,
        textStyle: { color: "#475569", fontSize: 11 },
        data: ["Cancelamento (%)", "Avaliação média"],
      },
      grid: {
        top: 44,
        left: 6,
        right: 8,
        bottom: 24,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#334155",
          fontSize: 11,
          fontWeight: 600,
          interval: 0,
          lineHeight: 14,
        },
      },
      yAxis: [
        {
          type: "value",
          splitNumber: 4,
          splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
          axisLabel: {
            color: "#64748b",
            fontSize: 10,
            formatter: "{value}%",
          },
        },
        {
          type: "value",
          min: 2.5,
          max: 5,
          splitLine: { show: false },
          axisLabel: {
            color: "#004080",
            fontSize: 10,
            formatter: (val: number) => formatNum(val, 1),
          },
        },
      ],
      series: [
        {
          name: "Cancelamento (%)",
          type: "bar",
          barMaxWidth: 32,
          itemStyle: { color: "#e11d48", borderRadius: [6, 6, 0, 0] },
          label: {
            show: true,
            position: "top",
            distance: 4,
            color: "#be123c",
            fontSize: 10,
            fontWeight: 700,
            formatter: (params: unknown) =>
              formatPct(Number((params as { value?: unknown }).value ?? 0)),
          },
          data: buckets.map((b) => b.cancel_rate_pct),
        },
        {
          name: "Avaliação média",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 7,
          lineStyle: { color: "#004080", width: 2.4 },
          itemStyle: { color: "#004080" },
          label: {
            show: true,
            position: "bottom",
            distance: 6,
            color: "#004080",
            fontSize: 10,
            fontWeight: 700,
            formatter: (params: unknown) =>
              formatNum(Number((params as { value?: unknown }).value ?? 0), 2),
          },
          data: buckets.map((b) => b.avg_rating),
        },
      ],
    };
    return opt;
  }, [buckets]);

  return <EChartBox option={option} className="h-60 w-full sm:h-64" />;
}