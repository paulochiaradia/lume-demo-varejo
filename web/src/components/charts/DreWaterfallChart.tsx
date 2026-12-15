import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { WaterfallStep } from "../../types/dashboard";
import {
  buildEvery100ReaisBreakdown,
  getShortWaterfallLabel,
} from "../../utils/financeFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatNum,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface DreWaterfallChartProps {
  steps: WaterfallStep[];
}

const SLICE_STYLE: Record<string, { bar: string; dot: string }> = {
  cmv: { bar: "bg-slate-600", dot: "bg-slate-600" },
  channel_fees: { bar: "bg-amber-500", dot: "bg-amber-500" },
  logistics_packaging: { bar: "bg-sky-500", dot: "bg-sky-500" },
  discounts_coupons: { bar: "bg-rose-500", dot: "bg-rose-500" },
  contribution_margin: { bar: "bg-emerald-600", dot: "bg-emerald-600" },
};

export function DreWaterfallChart({ steps }: DreWaterfallChartProps) {
  const per100Slices = useMemo(
    () => buildEvery100ReaisBreakdown(steps),
    [steps]
  );

  const { bases, bars, maxVal } = useMemo(() => {
    const assistBases: number[] = [];
    const barItems: Array<{
      value: number;
      raw: WaterfallStep;
      itemStyle: { color: string; borderRadius: number[] };
      label: { color: string };
    }> = [];

    let running = 0;
    let peak = 0;

    steps.forEach((step, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === steps.length - 1;
      const isDeduction = step.value < 0;

      if (isStart) {
        running = step.value;
        peak = Math.max(peak, running);
        assistBases.push(0);
        barItems.push({
          value: step.value,
          raw: step,
          itemStyle: { color: "#004080", borderRadius: [0, 6, 6, 0] },
          label: { color: "#0f172a" },
        });
      } else if (isDeduction) {
        const absVal = Math.abs(step.value);
        running = Math.max(0, running - absVal);
        assistBases.push(running);
        barItems.push({
          value: absVal,
          raw: step,
          itemStyle: { color: "#e11d48", borderRadius: [4, 4, 4, 4] },
          label: { color: "#be123c" },
        });
      } else if (isEnd) {
        const finalVal = Math.max(0, step.value);
        running = finalVal;
        assistBases.push(0);
        barItems.push({
          value: finalVal,
          raw: step,
          itemStyle: { color: "#059669", borderRadius: [0, 6, 6, 0] },
          label: { color: "#047857" },
        });
      } else {
        const subVal = Math.max(0, step.value);
        running = subVal;
        assistBases.push(0);
        barItems.push({
          value: subVal,
          raw: step,
          itemStyle: { color: "#475569", borderRadius: [0, 6, 6, 0] },
          label: { color: "#334155" },
        });
      }
    });

    return { bases: assistBases, bars: barItems, maxVal: peak };
  }, [steps]);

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
          if (idx === undefined || !steps[idx]) return "";

          const st = steps[idx];
          const sign = st.value < 0 ? "-" : "";
          return [
            `<div style="margin-bottom:4px"><strong>${st.label}</strong></div>`,
            `<div>Valor (90d): <strong>${sign}${formatBRL(Math.abs(st.value))}</strong></div>`,
            `<div>Peso sobre a receita: <strong>${formatPct(Math.abs(st.pct_of_gross))}</strong></div>`,
          ].join("");
        },
      },
      grid: {
        top: 8,
        left: 6,
        right: 76,
        bottom: 8,
        containLabel: true,
      },
      xAxis: {
        type: "value",
        max: maxVal > 0 ? Math.ceil(maxVal * 1.06) : undefined,
        splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
        axisLabel: { show: false },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: steps.map((s) => getShortWaterfallLabel(s)),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: "#334155",
          fontSize: 11,
          fontWeight: 600,
        },
      },
      series: [
        {
          name: "Base",
          type: "bar",
          stack: "dre",
          silent: true,
          itemStyle: { color: "transparent" },
          emphasis: { disabled: true },
          data: bases,
        },
        {
          name: "DRE",
          type: "bar",
          stack: "dre",
          barMaxWidth: 22,
          label: {
            show: true,
            position: "right",
            distance: 6,
            fontSize: 11,
            fontWeight: 700,
            formatter: (params: unknown) => {
              const idx = (params as { dataIndex?: number }).dataIndex;
              if (idx === undefined || !steps[idx]) return "";
              const st = steps[idx];
              const sign = st.value < 0 ? "-" : "";
              return `${sign}${formatBRLCompact(Math.abs(st.value))}`;
            },
          },
          data: bars,
        },
      ],
    };
    return opt;
  }, [steps, bases, bars, maxVal]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Para onde vai o faturamento (90 dias)
        </h3>
        <p className="text-xs text-slate-500">
          Da receita bruta até a margem de contribuição — antes de folha,
          aluguel e custos fixos.
        </p>
      </div>

      {/* BLOCO LÚDICO: A CADA R$ 100 VENDIDOS */}
      {per100Slices.length > 0 && (
        <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">
              A cada R$ 100 vendidos
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">
              sobram R${" "}
              {formatNum(
                per100Slices.find((s) => s.isMargin)?.reaisPer100 ?? 0,
                0
              )}{" "}
              antes de fixos
            </span>
          </div>

          <div
            role="img"
            aria-label="Distribuição de cada R$ 100 vendidos"
            className="mt-2 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-200"
          >
            {per100Slices.map((sl) => {
              const st = SLICE_STYLE[sl.id] ?? {
                bar: sl.isMargin ? "bg-emerald-600" : "bg-slate-400",
              };
              return (
                <div
                  key={sl.id}
                  title={`${sl.shortLabel}: R$ ${formatNum(sl.reaisPer100, 1)}`}
                  className={`h-full first:rounded-l-full last:rounded-r-full ${st.bar}`}
                  style={{ width: `${Math.max(2, sl.reaisPer100)}%` }}
                />
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] sm:grid-cols-3">
            {per100Slices.map((sl) => {
              const st = SLICE_STYLE[sl.id] ?? {
                dot: sl.isMargin ? "bg-emerald-600" : "bg-slate-400",
              };
              return (
                <div
                  key={sl.id}
                  className="flex items-center justify-between gap-1.5"
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${st.dot}`}
                    />
                    <span className="truncate">{sl.shortLabel}</span>
                  </span>
                  <strong
                    className={`shrink-0 ${
                      sl.isMargin ? "text-emerald-700" : "text-slate-900"
                    }`}
                  >
                    R$ {formatNum(sl.reaisPer100, 0)}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CASCATA HORIZONTAL (ZERO SOBREPOSIÇÃO NO CELULAR) */}
      <div className="mt-3">
        <EChartBox option={option} className="h-64 w-full sm:h-72" />
      </div>
    </section>
  );
}