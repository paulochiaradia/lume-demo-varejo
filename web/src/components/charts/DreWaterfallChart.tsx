import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { WaterfallStep, WaterfallStepType } from "../../types/dashboard";
import { formatBRL, formatBRLCompact, formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface DreWaterfallChartProps {
  steps: WaterfallStep[];
}

const STEP_COLORS: Record<WaterfallStepType, string> = {
  revenue: "#004080",
  deduction: "#e11d48",
  subtotal: "#404040",
  profit: "#059669",
};

export function DreWaterfallChart({ steps }: DreWaterfallChartProps) {
  const option = useMemo<EChartsOption>(() => {
    let running = 0;
    const bases: number[] = [];
    const bars: { value: number; itemStyle: { color: string } }[] = [];

    for (const step of steps) {
      if (step.step_type === "deduction") {
        const nextRunning = running + step.value;
        bases.push(Math.max(0, Number(nextRunning.toFixed(2))));
        bars.push({
          value: Number(Math.abs(step.value).toFixed(2)),
          itemStyle: { color: STEP_COLORS.deduction },
        });
        running = nextRunning;
      } else {
        bases.push(0);
        bars.push({
          value: Number(Math.abs(step.value).toFixed(2)),
          itemStyle: { color: STEP_COLORS[step.step_type] },
        });
        running = step.value;
      }
    }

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
          if (idx === undefined || !steps[idx]) return "";

          const s = steps[idx];
          const sign = s.value < 0 ? "-" : "";
          return [
            `<div style="margin-bottom:4px"><strong>${s.label}</strong></div>`,
            `<div>Valor (90d): <strong>${sign}${formatBRL(Math.abs(s.value))}</strong></div>`,
            `<div>% do Faturamento Bruto: <strong>${formatPct(Math.abs(s.pct_of_gross), 1)}</strong></div>`,
          ].join("");
        },
      },
      grid: {
        top: 28,
        left: 8,
        right: 12,
        bottom: 24,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: steps.map((s) => s.label),
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: {
          color: "#475569",
          fontSize: 11,
          interval: 0,
          rotate: 18,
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
          name: "Base",
          type: "bar",
          stack: "dre",
          silent: true,
          itemStyle: { color: "transparent" },
          emphasis: { itemStyle: { color: "transparent" } },
          data: bases,
        },
        {
          name: "DRE",
          type: "bar",
          stack: "dre",
          barMaxWidth: 44,
          label: {
            show: true,
            position: "top",
            color: "#334155",
            fontSize: 11,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const idx = (params as { dataIndex?: number }).dataIndex;
              if (idx === undefined || !steps[idx]) return "";
              const s = steps[idx];
              const prefix = s.value < 0 ? "-" : "";
              return `${prefix}${formatBRLCompact(Math.abs(s.value))}`;
            },
          },
          data: bars,
        },
      ],
    };
  }, [steps]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Cascata da Margem de Contribuição (90 dias)
        </h3>
        <p className="text-xs text-slate-500">
          Após CMV, comissões, taxas, cupons, embalagem e entrega — antes de folha, aluguel e custos fixos.
        </p>
      </div>
      <EChartBox option={option} className="h-80 w-full" />
    </section>
  );
}