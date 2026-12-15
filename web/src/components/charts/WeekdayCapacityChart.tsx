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
          if (idx === undefined || !days[idx]) return "";

          const d = days[idx];
          const status = d.is_idle_capacity
            ? '<span style="color:#34d399;font-weight:600">Janela ideal para campanha</span>'
            : d.weekday === 4 || d.weekday === 5
              ? '<span style="color:#fb7185;font-weight:600">Chapa no limite (evitar pico)</span>'
              : '<span style="color:#cbd5e1">Fluxo intermediário</span>';

          return [
            `<div style="margin-bottom:4px"><strong>${d.weekday_label}</strong> • ${status}</div>`,
            `<div>Receita média/dia: <strong>${formatBRL(d.avg_daily_revenue_brl)}</strong></div>`,
            `<div>Pedidos médios/dia: <strong>${formatNum(d.avg_daily_orders, 1)}</strong></div>`,
            `<div>Preparo médio: <strong>${formatMin(d.avg_prep_min)}</strong></div>`,
            `<div>Cancelamento: <strong>${formatPct(d.cancel_rate_pct)}</strong></div>`,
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
        data: days.map((d) => d.weekday_label),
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
          name: "Prep. (min)",
          nameTextStyle: { color: "#d97706", fontSize: 11 },
          splitLine: { show: false },
          axisLabel: {
            color: "#d97706",
            fontSize: 11,
            formatter: "{value}m",
          },
        },
      ],
      series: [
        {
          name: "Receita Média / Dia",
          type: "bar",
          barMaxWidth: 38,
          data: days.map((d) => ({
            value: d.avg_daily_revenue_brl,
            itemStyle: {
              color: d.is_idle_capacity
                ? "#059669"
                : d.weekday === 4 || d.weekday === 5
                  ? "#e11d48"
                  : "#004080",
              borderRadius: [4, 4, 0, 0],
            },
          })),
        },
        {
          name: "Preparo Médio (min)",
          type: "line",
          yAxisIndex: 1,
          symbolSize: 7,
          lineStyle: { color: "#d97706", width: 2.2 },
          itemStyle: { color: "#d97706" },
          data: days.map((d) => d.avg_prep_min),
        },
      ],
    };
  }, [days]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Onde o Influenciador Entra: Capacidade Ociosa vs. Pico
          </h3>
          <p className="text-xs text-slate-500">
            Verde (Seg–Qua): cozinha folgada com espaço para crescer sem atrasos • Vermelho (Sex–Sáb): chapa saturada.
          </p>
        </div>
      </div>
      <EChartBox option={option} className="h-76 w-full" />
    </section>
  );
}