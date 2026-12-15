import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { DailySeriesPoint } from "../../types/dashboard";
import { formatBRL, formatBRLCompact, formatShortDate } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface ExecutiveTrendChartProps {
  series: DailySeriesPoint[];
}

export function ExecutiveTrendChart({ series }: ExecutiveTrendChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const dates = series.map((p) => formatShortDate(p.date));
    let lastHistoricalIdx = -1;
    series.forEach((p, idx) => {
      if (!p.is_forecast) lastHistoricalIdx = idx;
    });

    const histRevenue = series.map((p) =>
      p.is_forecast ? null : p.gross_revenue
    );
    const histProfit = series.map((p) => (p.is_forecast ? null : p.net_profit));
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

    const splitLabel =
      lastHistoricalIdx >= 0 ? dates[lastHistoricalIdx] : undefined;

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
            ? '<span style="color:#93c5fd;font-weight:600">Projeção 14d</span>'
            : '<span style="color:#cbd5e1">Realizado</span>';

          const lines = [
            `<div style="margin-bottom:4px"><strong>${formatShortDate(pt.date)}</strong> • ${badge}</div>`,
            `<div>Faturamento: <strong>${formatBRL(pt.gross_revenue)}</strong></div>`,
            `<div>Lucro Operacional: <strong style="color:#34d399">${formatBRL(pt.net_profit)}</strong></div>`,
            `<div>Pedidos: <strong>${pt.orders}</strong></div>`,
          ];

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
          "Lucro Operacional",
          "Projeção (14d)",
        ],
      },
      grid: {
        top: 40,
        left: 12,
        right: 16,
        bottom: 24,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: { color: "#64748b", fontSize: 11 },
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
          areaStyle: { color: "rgba(0, 64, 128, 0.14)" },
          silent: true,
          tooltip: { show: false },
        },
        {
          name: "Faturamento Real",
          type: "line",
          data: histRevenue,
          smooth: 0.25,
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
                { offset: 0, color: "rgba(0, 64, 128, 0.16)" },
                { offset: 1, color: "rgba(0, 64, 128, 0.01)" },
              ],
            },
          },
          markLine: splitLabel
            ? {
                silent: true,
                symbol: "none",
                lineStyle: { color: "#94a3b8", type: "dashed" },
                label: {
                  formatter: "Início Projeção",
                  color: "#475569",
                  fontSize: 11,
                  position: "insideEndTop",
                },
                data: [{ xAxis: splitLabel }],
              }
            : undefined,
        },
        {
          name: "Lucro Operacional",
          type: "line",
          data: histProfit,
          smooth: 0.25,
          showSymbol: false,
          lineStyle: { color: "#059669", width: 2 },
          itemStyle: { color: "#059669" },
        },
        {
          name: "Projeção (14d)",
          type: "line",
          data: forecastRevenue,
          smooth: 0.25,
          showSymbol: false,
          lineStyle: { color: "#d97706", width: 2.2, type: "dashed" },
          itemStyle: { color: "#d97706" },
        },
      ],
    };
  }, [series]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Evolução Diária e Projeção de Faturamento (14 dias)
          </h3>
          <p className="text-xs text-slate-500">
            Série histórica de 90 dias com modelo sazonal semanal (Holt-Winters) e banda de confiança.
          </p>
        </div>
      </div>
      <EChartBox option={option} className="h-72 w-full sm:h-80" />
    </section>
  );
}