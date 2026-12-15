import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { ChannelPerformance } from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface ChannelComparisonChartProps {
  channels: ChannelPerformance[];
}

const SHORT_CHANNEL_LABELS: Record<string, string> = {
  ifood: "iFood",
  whatsapp_proprio: "WhatsApp",
  balcao_salao: "Balcão",
};

export function ChannelComparisonChart({
  channels,
}: ChannelComparisonChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const labels = channels.map(
      (c) => SHORT_CHANNEL_LABELS[c.channel_id] ?? c.label
    );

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
          if (idx === undefined || !channels[idx]) return "";

          const ch = channels[idx];
          const feesAndCoupons =
            ch.commission_total + ch.payment_fees_total + ch.coupon_cost_total;
          return [
            `<div style="margin-bottom:4px"><strong>${ch.label}</strong></div>`,
            `<div>Faturamento (90d): <strong>${formatBRLCompact(ch.gross_revenue)}</strong></div>`,
            `<div>Margem de contrib.: <strong style="color:#34d399">${formatBRLCompact(ch.contribution_margin)}</strong> (${formatPct(ch.contribution_margin_pct)})</div>`,
            `<div>Sobra por pedido: <strong style="color:#34d399">${formatBRL(ch.contribution_per_order)}</strong></div>`,
            `<div>Taxas + cupons: <strong style="color:#fb7185">-${formatBRLCompact(feesAndCoupons)}</strong></div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 12,
        textStyle: { color: "#475569", fontSize: 11 },
        data: ["Faturamento", "Margem (R$)", "Margem (%)"],
      },
      grid: {
        top: 44,
        left: 6,
        right: 8,
        bottom: 20,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#334155",
          fontSize: 12,
          fontWeight: 600,
          interval: 0,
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
            formatter: (val: number) => formatBRLCompact(val),
          },
        },
        {
          type: "value",
          min: 0,
          max: 70,
          splitLine: { show: false },
          axisLabel: {
            color: "#d97706",
            fontSize: 10,
            formatter: "{value}%",
          },
        },
      ],
      series: [
        {
          name: "Faturamento",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "#004080", borderRadius: [6, 6, 0, 0] },
          data: channels.map((c) => c.gross_revenue),
        },
        {
          name: "Margem (R$)",
          type: "bar",
          barMaxWidth: 28,
          itemStyle: { color: "#059669", borderRadius: [6, 6, 0, 0] },
          data: channels.map((c) => c.contribution_margin),
        },
        {
          name: "Margem (%)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 7,
          lineStyle: { color: "#d97706", width: 2.4 },
          itemStyle: { color: "#d97706" },
          label: {
            show: true,
            position: "top",
            distance: 6,
            color: "#b45309",
            fontSize: 11,
            fontWeight: 700,
            formatter: (params: unknown) =>
              formatPct(Number((params as { value?: unknown }).value ?? 0)),
          },
          data: channels.map((c) => c.contribution_margin_pct),
        },
      ],
    };
    return opt;
  }, [channels]);

  return <EChartBox option={option} className="h-60 w-full sm:h-64" />;
}