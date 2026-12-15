import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import { CalendarDays } from "lucide-react";
import type {
  ForecastSummary,
  MonTueBenchmark,
  WeekdayCapacityMetric,
} from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatMin,
  formatNum,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface WeekdayOverviewChartProps {
  days: WeekdayCapacityMetric[];
  benchmark: MonTueBenchmark;
  forecastSummary: ForecastSummary;
}

export function WeekdayOverviewChart({
  days,
  benchmark,
  forecastSummary,
}: WeekdayOverviewChartProps) {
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
            ? '<span style="color:#34d399;font-weight:600">Espaço para crescer</span>'
            : d.weekday === 4 || d.weekday === 5
              ? '<span style="color:#fb7185;font-weight:600">Pico da cozinha</span>'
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
      grid: {
        top: 26,
        left: 6,
        right: 6,
        bottom: 22,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: days.map((d) => d.weekday_label),
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: { color: "#475569", fontSize: 11, fontWeight: 600 },
      },
      yAxis: {
        type: "value",
        splitNumber: 4,
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 10,
          formatter: (val: number) =>
            val === 0 ? "R$ 0" : `${formatNum(val / 1000, 0)} mil`,
        },
      },
      series: [
        {
          name: "Faturamento médio/dia",
          type: "bar",
          barMaxWidth: 32,
          label: {
            show: true,
            position: "top",
            distance: 4,
            color: "#334155",
            fontSize: 10,
            fontWeight: 700,
            formatter: (params: unknown) => {
              const val = Number((params as { value?: unknown }).value ?? 0);
              return `${formatNum(val / 1000, 1)}k`;
            },
          },
          data: days.map((d) => ({
            value: d.avg_daily_revenue_brl,
            itemStyle: {
              color: d.is_idle_capacity
                ? "#059669"
                : d.weekday === 4 || d.weekday === 5
                  ? "#e11d48"
                  : "#004080",
              borderRadius: [6, 6, 0, 0],
            },
          })),
        },
      ],
    };
    return opt;
  }, [days]);

  const monTueAvg =
    (benchmark.mon_avg_revenue_brl + benchmark.tue_avg_revenue_brl) / 2;
  const deltaSign = forecastSummary.delta_vs_previous_pct > 0 ? "+" : "";
  const hasHolidayEffect = forecastSummary.holiday_note
    .toLowerCase()
    .includes("natal");

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-lume-navy">
            <CalendarDays className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Faturamento médio por dia da semana
            </h3>
            <p className="text-xs text-slate-500">
              Seg e ter vendem{" "}
              <strong className="text-slate-700">
                {formatBRLCompact(monTueAvg)}/dia
              </strong>{" "}
              — cerca de metade de sábado (
              <strong className="text-rose-700">
                {formatBRLCompact(benchmark.sat_avg_revenue_brl)}
              </strong>
              ).
            </p>
          </div>
        </div>
      </div>

      {/* LEGENDA COMPACTA */}
      <div className="mb-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
          Seg–Qua (espaço para crescer)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
          Sex–Sáb (pico)
        </span>
      </div>

      <EChartBox option={option} className="h-52 w-full sm:h-56" />

      {/* FAIXA DE PREVISÃO COM EXPLICAÇÃO DO EFEITO NATAL */}
      <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-xs text-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span>
            <strong className="text-slate-900">
              Previsão próximos {forecastSummary.days} dias:
            </strong>{" "}
            {formatBRLCompact(forecastSummary.total_projected_revenue_brl)}
          </span>
          <span
            className={`font-semibold ${
              forecastSummary.delta_vs_previous_pct >= 0
                ? "text-emerald-700"
                : "text-amber-800"
            }`}
          >
            {deltaSign}
            {formatNum(forecastSummary.delta_vs_previous_pct, 1)}%
            {hasHolidayEffect ? " • efeito Natal" : ""}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Faixa esperada:{" "}
          {formatBRLCompact(forecastSummary.total_lower_bound_brl)} a{" "}
          {formatBRLCompact(forecastSummary.total_upper_bound_brl)} (considera
          movimento reduzido em 24 e 25/12).
        </p>
      </div>
    </section>
  );
}