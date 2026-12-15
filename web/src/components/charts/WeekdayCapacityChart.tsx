import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { WeekdayCapacityMetric } from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface WeekdayCapacityChartProps {
  days: WeekdayCapacityMetric[];
}

export function WeekdayCapacityChart({ days }: WeekdayCapacityChartProps) {
  const option = useMemo<EChartsOption>(() => {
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
          if (idx === undefined || !days[idx]) return "";

          const d = days[idx];
          const status = d.is_idle_capacity
            ? '<span style="color:#34d399;font-weight:600">Janela ideal para campanha</span>'
            : d.weekday === 4 || d.weekday === 5
              ? '<span style="color:#fb7185;font-weight:600">Chapa no limite (evitar pico)</span>'
              : '<span style="color:#cbd5e1">Fluxo intermediário</span>';

          return [
            `<div style="margin-bottom:4px"><strong>${d.weekday_label}</strong> • ${status}</div>`,
            `<div>Faturamento médio: <strong>${formatBRL(d.avg_daily_revenue_brl)}</strong></div>`,
            `<div>Pedidos por dia: <strong>${formatNum(d.avg_daily_orders, 0)}</strong></div>`,
            `<div>Preparo médio: <strong>${formatMin(d.avg_prep_min)}</strong></div>`,
            `<div>Cancelamentos: <strong>${formatPct(d.cancel_rate_pct)}</strong></div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: "#475569", fontSize: 11 },
      },
      grid: {
        top: 38,
        left: 6,
        right: 8,
        bottom: 18,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: days.map((d) => d.weekday_label),
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: { color: "#475569", fontSize: 11, fontWeight: 600 },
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
          name: "Preparo",
          nameTextStyle: { color: "#d97706", fontSize: 10 },
          splitLine: { show: false },
          axisLabel: {
            color: "#d97706",
            fontSize: 10,
            formatter: "{value} min",
          },
        },
      ],
      series: [
        {
          name: "Faturamento / dia",
          type: "bar",
          barMaxWidth: 30,
          data: days.map((d) => ({
            value: d.avg_daily_revenue_brl,
            itemStyle: {
              color: d.is_idle_capacity
                ? "#059669"
                : d.weekday === 4 || d.weekday === 5
                  ? "#e11d48"
                  : "#004080",
              borderRadius: [5, 5, 0, 0],
            },
          })),
        },
        {
          name: "Preparo médio",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 6,
          lineStyle: { color: "#d97706", width: 2.2 },
          itemStyle: { color: "#d97706" },
          data: days.map((d) => d.avg_prep_min),
        },
      ],
    };
    return opt;
  }, [days]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2">
        <h3 className="text-sm font-bold text-slate-900">
          Quando divulgar: folga na cozinha vs. pico
        </h3>
        <p className="text-xs text-slate-500">
          Verde (Seg–Qua): espaço para crescer sem atrasos • Vermelho (Sex–Sáb):
          chapa no limite.
        </p>
      </div>
      <EChartBox option={option} className="h-56 w-full sm:h-64" />
    </section>
  );
}