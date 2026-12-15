import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { DailySeriesPoint, ForecastSummary } from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatDayMonth,
  formatNum,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface WeeklyTrendChartProps {
  series: DailySeriesPoint[];
  forecastSummary: ForecastSummary;
}

interface WeeklyBucket {
  label: string;
  rangeLabel: string;
  revenue: number;
  contribution: number;
  orders: number;
  isForecast: boolean;
}

function buildWeeklyBuckets(series: DailySeriesPoint[]): WeeklyBucket[] {
  const hist = series.filter((p) => !p.is_forecast);
  const fc = series.filter((p) => p.is_forecast);

  const fullHist = hist.slice(-(Math.floor(hist.length / 7) * 7));
  const buckets: WeeklyBucket[] = [];

  const pushChunks = (points: DailySeriesPoint[], isForecast: boolean) => {
    for (let i = 0; i < points.length; i += 7) {
      const chunk = points.slice(i, i + 7);
      if (chunk.length === 0) continue;
      const start = chunk[0].date;
      const end = chunk[chunk.length - 1].date;
      buckets.push({
        label: formatDayMonth(start),
        rangeLabel: `${formatDayMonth(start)} a ${formatDayMonth(end)}`,
        revenue: Number(
          chunk.reduce((sum, p) => sum + p.gross_revenue, 0).toFixed(2)
        ),
        contribution: Number(
          chunk.reduce((sum, p) => sum + p.contribution_margin, 0).toFixed(2)
        ),
        orders: chunk.reduce((sum, p) => sum + p.orders, 0),
        isForecast,
      });
    }
  };

  pushChunks(fullHist, false);
  pushChunks(fc, true);
  return buckets;
}

export function WeeklyTrendChart({
  series,
  forecastSummary,
}: WeeklyTrendChartProps) {
  const buckets = useMemo(() => buildWeeklyBuckets(series), [series]);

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
          if (idx === undefined || !buckets[idx]) return "";

          const wk = buckets[idx];
          const tag = wk.isForecast
            ? '<span style="color:#fbbf24;font-weight:600">Projeção</span>'
            : '<span style="color:#cbd5e1">Realizado</span>';

          return [
            `<div style="margin-bottom:4px"><strong>Sem. ${wk.rangeLabel}</strong> • ${tag}</div>`,
            `<div>Faturamento: <strong>${formatBRL(wk.revenue)}</strong></div>`,
            `<div>Margem de Contrib.: <strong style="color:#34d399">${formatBRL(wk.contribution)}</strong></div>`,
            `<div>Pedidos: <strong>${wk.orders.toLocaleString("pt-BR")}</strong></div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: "#475569", fontSize: 11 },
        data: ["Faturamento", "Margem"],
      },
      grid: {
        top: 34,
        left: 6,
        right: 8,
        bottom: 20,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: buckets.map((b) => (b.isForecast ? `${b.label}*` : b.label)),
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#64748b",
          fontSize: 10,
          interval: 1,
        },
      },
      yAxis: {
        type: "value",
        splitNumber: 4,
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 10,
          formatter: (val: number) => formatBRLCompact(val),
        },
      },
      series: [
        {
          name: "Faturamento",
          type: "bar",
          barMaxWidth: 22,
          data: buckets.map((b) => ({
            value: b.revenue,
            itemStyle: b.isForecast
              ? {
                  color: "rgba(217, 119, 6, 0.28)",
                  borderColor: "#d97706",
                  borderWidth: 1.5,
                  borderType: "dashed" as const,
                  borderRadius: [5, 5, 0, 0],
                }
              : {
                  color: "#004080",
                  borderRadius: [5, 5, 0, 0],
                },
          })),
        },
        {
          name: "Margem",
          type: "line",
          smooth: 0.25,
          symbolSize: 5,
          lineStyle: { color: "#059669", width: 2.2 },
          itemStyle: { color: "#059669" },
          data: buckets.map((b) => b.contribution),
        },
      ],
    };
    return opt;
  }, [buckets]);

  const deltaSign = forecastSummary.delta_vs_previous_pct > 0 ? "+" : "";

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Ritmo semanal e previsão (14 dias)
          </h3>
          <p className="text-xs text-slate-500">
            Blocos de 7 dias • barras tracejadas (*) projetam as próximas 2 semanas.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 self-start rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-[11px] text-slate-700">
          <span className="font-semibold text-slate-900">
            Próx. 14d: {formatBRLCompact(forecastSummary.total_projected_revenue_brl)}
          </span>
          <span
            className={`font-semibold ${
              forecastSummary.delta_vs_previous_pct >= 0
                ? "text-emerald-700"
                : "text-amber-800"
            }`}
          >
            ({deltaSign}
            {formatNum(forecastSummary.delta_vs_previous_pct, 1)}%)
          </span>
        </div>
      </div>

      <EChartBox option={option} className="h-56 w-full sm:h-64" />

      <p className="mt-2 text-[11px] text-slate-500">
        {forecastSummary.holiday_note} Faixa esperada:{" "}
        <strong className="text-slate-700">
          {formatBRLCompact(forecastSummary.total_lower_bound_brl)} –{" "}
          {formatBRLCompact(forecastSummary.total_upper_bound_brl)}
        </strong>
        .
      </p>
    </section>
  );
}