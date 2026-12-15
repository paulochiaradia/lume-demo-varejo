import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type {
  ChartEvent,
  DailySeriesPoint,
  ForecastSummary,
} from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatDayMonth,
  formatNum,
  formatShortDate,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface ExecutiveTrendChartProps {
  series: DailySeriesPoint[];
  forecastSummary: ForecastSummary;
  events: ChartEvent[];
}

const EVENT_COLORS: Record<ChartEvent["event_type"], string> = {
  peak: "#059669",
  commercial: "#004080",
  holiday: "#e11d48",
};

export function ExecutiveTrendChart({
  series,
  forecastSummary,
  events,
}: ExecutiveTrendChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const labels = series.map((p) => formatDayMonth(p.date));
    const dateToIdx = new Map<string, number>();
    series.forEach((p, i) => dateToIdx.set(p.date, i));

    let lastHistoricalIdx = -1;
    let firstForecastIdx = -1;
    series.forEach((p, idx) => {
      if (!p.is_forecast) lastHistoricalIdx = idx;
      if (p.is_forecast && firstForecastIdx === -1) firstForecastIdx = idx;
    });

    const histRevenue = series.map((p) =>
      p.is_forecast ? null : p.gross_revenue
    );
    const histContrib = series.map((p) =>
      p.is_forecast ? null : p.contribution_margin
    );
    const forecastRevenue = series.map((p, idx) =>
      p.is_forecast || idx === lastHistoricalIdx ? p.gross_revenue : null
    );
    const bandLower = series.map((p) =>
      p.is_forecast && p.lower_bound !== null ? p.lower_bound : null
    );
    const bandSpread = series.map((p) =>
      p.is_forecast && p.lower_bound !== null && p.upper_bound !== null
        ? Number((p.upper_bound - p.lower_bound).toFixed(2))
        : null
    );

    const markPointData = events
      .map((ev) => {
        const idx = dateToIdx.get(ev.date);
        if (idx === undefined) return null;
        const pt = series[idx];
        return {
          name: ev.label,
          coord: [idx, pt.gross_revenue],
          value: ev.label,
          symbol: "circle",
          symbolSize: 8,
          itemStyle: {
            color: EVENT_COLORS[ev.event_type],
            borderColor: "#ffffff",
            borderWidth: 2,
          },
          label: {
            show: true,
            position: ev.event_type === "holiday" ? ("bottom" as const) : ("top" as const),
            distance: 8,
            formatter: ev.label,
            color: EVENT_COLORS[ev.event_type],
            backgroundColor: "rgba(255,255,255,0.92)",
            borderColor: "#e2e8f0",
            borderWidth: 1,
            borderRadius: 4,
            padding: [2, 6],
            fontSize: 10,
            fontWeight: 600,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const forecastAreaData: [
  { xAxis: number; name: string },
  { xAxis: number },
][] =
  firstForecastIdx >= 0
    ? [
        [
          {
            xAxis: firstForecastIdx,
            name: `Projeção (${formatDayMonth(forecastSummary.start_date)}–${formatDayMonth(forecastSummary.end_date)})`,
          },
          { xAxis: series.length - 1 },
        ],
      ]
    : [];
    const forecastLineData =
      firstForecastIdx >= 0
        ? [
            {
              xAxis: firstForecastIdx,
              label: {
                formatter: `Projeção (${formatDayMonth(forecastSummary.start_date)})`,
                position: "end" as const,
                distance: 8,
                color: "#b45309",
                backgroundColor: "#fffbeb",
                borderColor: "#fde68a",
                borderWidth: 1,
                borderRadius: 4,
                padding: [2, 6],
                fontSize: 10,
                fontWeight: 600,
              },
            },
          ]
        : [];

    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (rawParams: unknown) => {
          const items = Array.isArray(rawParams) ? rawParams : [];
          const first = items[0] as { dataIndex?: number } | undefined;
          const idx = first?.dataIndex;
          if (idx === undefined || !series[idx]) return "";

          const pt = series[idx];
          const badge = pt.is_forecast
            ? '<span style="color:#fbbf24;font-weight:600">Projeção 14d</span>'
            : '<span style="color:#cbd5e1">Realizado</span>';
          const evMatch = events.find((e) => e.date === pt.date);

          const lines = [
            `<div style="margin-bottom:4px"><strong>${formatShortDate(pt.date)}</strong> • ${badge}</div>`,
          ];
          if (evMatch) {
            lines.push(
              `<div style="margin-bottom:4px;color:#93c5fd;font-weight:600">Evento: ${evMatch.label}</div>`
            );
          }
          lines.push(
            `<div>Faturamento: <strong>${formatBRL(pt.gross_revenue)}</strong></div>`,
            `<div>Margem de Contribuição: <strong style="color:#34d399">${formatBRL(pt.contribution_margin)}</strong></div>`,
            `<div>Pedidos: <strong>${pt.orders.toLocaleString("pt-BR")}</strong></div>`
          );

          if (
            pt.is_forecast &&
            pt.lower_bound !== null &&
            pt.upper_bound !== null
          ) {
            lines.push(
              `<div style="margin-top:4px;color:#94a3b8">Faixa esperada: ${formatBRL(pt.lower_bound)} – ${formatBRL(pt.upper_bound)}</div>`
            );
          }
          return lines.join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: "#475569", fontSize: 12 },
        data: [
          "Faturamento Real",
          "Margem de Contribuição",
          "Projeção (14d)",
        ],
      },
      grid: {
        top: 62,
        left: 12,
        right: 20,
        bottom: 24,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 11,
          interval: (index: number) =>
            index % 7 === 0 ||
            index === lastHistoricalIdx ||
            index === series.length - 1,
        },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 11,
          formatter: (val: number) => formatBRLCompact(val),
        },
      },
      series: [
        {
          name: "Base Confiança",
          type: "line",
          stack: "forecast-band",
          data: bandLower,
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { opacity: 0 },
          silent: true,
          tooltip: { show: false },
        },
        {
          name: "Faixa de Confiança",
          type: "line",
          stack: "forecast-band",
          data: bandSpread,
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(217, 119, 6, 0.14)" },
          silent: true,
          tooltip: { show: false },
        },
        {
          name: "Faturamento Real",
          type: "line",
          data: histRevenue,
          smooth: 0.2,
          showSymbol: false,
          lineStyle: { color: "#004080", width: 2.2 },
          itemStyle: { color: "#004080" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(0, 64, 128, 0.15)" },
                { offset: 1, color: "rgba(0, 64, 128, 0.01)" },
              ],
            },
          },
          markPoint: {
            data: markPointData,
          },
          markArea: {
            silent: true,
            itemStyle: { color: "rgba(254, 243, 199, 0.22)" },
            label: { show: false },
            data: forecastAreaData,
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#d97706", type: "dashed", width: 1.5 },
            data: forecastLineData,
          },
        },
        {
          name: "Margem de Contribuição",
          type: "line",
          data: histContrib,
          smooth: 0.2,
          showSymbol: false,
          lineStyle: { color: "#059669", width: 2 },
          itemStyle: { color: "#059669" },
        },
        {
          name: "Projeção (14d)",
          type: "line",
          data: forecastRevenue,
          smooth: 0.2,
          showSymbol: false,
          lineStyle: { color: "#d97706", width: 2.2, type: "dashed" },
          itemStyle: { color: "#d97706" },
        },
      ],
    };
  }, [series, forecastSummary, events]);

  const deltaSign = forecastSummary.delta_vs_previous_pct > 0 ? "+" : "";

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Evolução Diária e Projeção de Faturamento (14 dias)
          </h3>
          <p className="text-xs text-slate-500">
            {forecastSummary.holiday_note}
          </p>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">
            Próximos {forecastSummary.days} dias:{" "}
            {formatBRLCompact(forecastSummary.total_projected_revenue_brl)}
          </span>{" "}
          <span>
            (faixa {formatBRLCompact(forecastSummary.total_lower_bound_brl)}–
            {formatBRLCompact(forecastSummary.total_upper_bound_brl)})
          </span>
          <span
            className={`ml-1.5 font-semibold ${
              forecastSummary.delta_vs_previous_pct >= 0
                ? "text-emerald-700"
                : "text-rose-700"
            }`}
          >
            {deltaSign}
            {formatNum(forecastSummary.delta_vs_previous_pct, 1)}% vs.{" "}
            {forecastSummary.days}d anteriores
          </span>
        </div>
      </div>

      <EChartBox option={option} className="h-80 w-full sm:h-88" />
    </section>
  );
}