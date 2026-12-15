import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { MenuItemMetric, MenuQuadrant } from "../../types/dashboard";
import { formatBRL, formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface MenuBcgChartProps {
  items: MenuItemMetric[];
  avgUnitsThreshold: number;
  avgMarginThreshold: number;
}

const QUADRANT_META: Record<
  MenuQuadrant,
  { label: string; color: string }
> = {
  star: { label: "Estrelas", color: "#059669" },
  puzzle: { label: "Quebra-Cabeças", color: "#004080" },
  plowhorse: { label: "Cavalos de Batalha", color: "#d97706" },
  dog: { label: "Abacaxis", color: "#e11d48" },
};

const QUADRANT_ORDER: MenuQuadrant[] = ["star", "puzzle", "plowhorse", "dog"];

export function MenuBcgChart({
  items,
  avgUnitsThreshold,
  avgMarginThreshold,
}: MenuBcgChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const maxProfit = Math.max(...items.map((i) => i.total_profit), 1);

    const series = QUADRANT_ORDER.map((quadrant) => {
      const qItems = items.filter((i) => i.quadrant === quadrant);
      const meta = QUADRANT_META[quadrant];

      return {
        name: meta.label,
        type: "scatter" as const,
        itemStyle: {
          color: meta.color,
          opacity: 0.85,
          borderColor: "#ffffff",
          borderWidth: 1.5,
        },
        symbolSize: (val: unknown) => {
          const arr = Array.isArray(val) ? val : [];
          const profit = Number(arr[2] ?? 0);
          const ratio = Math.max(0, profit) / maxProfit;
          return Math.round(16 + Math.sqrt(ratio) * 32);
        },
        label: {
          show: true,
          position: "top" as const,
          color: "#334155",
          fontSize: 10,
          formatter: (params: unknown) => {
            const p = params as { value?: unknown };
            const idx = Array.isArray(p.value) ? Number(p.value[3]) : -1;
            const item = items[idx];
            if (!item) return "";
            return item.name.length > 18
              ? `${item.name.slice(0, 17)}…`
              : item.name;
          },
        },
        data: qItems.map((item) => {
          const globalIdx = items.indexOf(item);
          return [
            item.units_sold,
            item.margin_pct,
            item.total_profit,
            globalIdx,
          ];
        }),
        markLine:
          quadrant === "star"
            ? {
                silent: true,
                symbol: "none",
                lineStyle: { color: "#94a3b8", type: "dashed" as const },
                label: { color: "#64748b", fontSize: 10 },
                data: [
                  {
                    xAxis: avgUnitsThreshold,
                    name: "Média Giro",
                    label: {
                      formatter: `Média: ${Math.round(avgUnitsThreshold)} un.`,
                      position: "insideEndTop" as const,
                    },
                  },
                  {
                    yAxis: avgMarginThreshold,
                    name: "Média Margem",
                    label: {
                      formatter: `Média: ${formatPct(avgMarginThreshold)}`,
                      position: "insideEndTop" as const,
                    },
                  },
                ],
              }
            : undefined,
      };
    });

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value?: unknown };
          const idx = Array.isArray(p.value) ? Number(p.value[3]) : -1;
          const item = items[idx];
          if (!item) return "";

          const q = QUADRANT_META[item.quadrant];
          return [
            `<div style="margin-bottom:4px"><strong>${item.name}</strong> <span style="color:#94a3b8">(${item.category})</span></div>`,
            `<div style="margin-bottom:4px;color:${q.color};font-weight:600">${q.label}</div>`,
            `<div>Volume (90d): <strong>${item.units_sold.toLocaleString("pt-BR")} un.</strong></div>`,
            `<div>Margem Bruta Média: <strong>${formatPct(item.margin_pct)}</strong></div>`,
            `<div>Margem Líq. iFood: <strong>${formatPct(item.ifood_margin_pct)}</strong></div>`,
            `<div>Lucro Total: <strong style="color:#34d399">${formatBRL(item.total_profit)}</strong></div>`,
            `<div>Lucro / min de preparo: <strong>${formatBRL(item.profit_per_prep_min)}/min</strong> (${item.prep_time_min} min)</div>`,
          ].join("");
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: "#475569", fontSize: 12 },
      },
      grid: {
        top: 44,
        left: 16,
        right: 28,
        bottom: 32,
        containLabel: true,
      },
      xAxis: {
        type: "value",
        name: "Unidades vendidas (90d)",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { color: "#64748b", fontSize: 11 },
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: { color: "#64748b", fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: "Margem (%)",
        nameTextStyle: { color: "#64748b", fontSize: 11 },
        min: (val: { min: number }) => Math.max(0, Math.floor(val.min - 5)),
        max: (val: { max: number }) => Math.min(100, Math.ceil(val.max + 5)),
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 11,
          formatter: "{value}%",
        },
      },
      series,
    };
  }, [items, avgUnitsThreshold, avgMarginThreshold]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
          Engenharia de Cardápio (Matriz Popularidade × Margem)
        </h3>
        <p className="text-xs text-slate-500">
          Tamanho da bolha representa o lucro bruto total gerado pelo item nos 90 dias.
        </p>
      </div>
      <EChartBox option={option} className="h-88 w-full sm:h-96" />
    </section>
  );
}