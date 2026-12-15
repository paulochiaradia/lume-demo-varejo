import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { MenuItemMetric, MenuQuadrant } from "../../types/dashboard";
import {
  QUADRANT_META,
  QUADRANT_ORDER,
} from "../../utils/menuFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface MenuMatrixChartProps {
  items: MenuItemMetric[];
  avgUnitsThreshold: number;
  avgUnitMarginThreshold: number;
  selectedQuadrant: MenuQuadrant | "all";
  onSelectQuadrant: (q: MenuQuadrant | "all") => void;
  onSelectItem: (item: MenuItemMetric) => void;
}

export function MenuMatrixChart({
  items,
  avgUnitsThreshold,
  avgUnitMarginThreshold,
  selectedQuadrant,
  onSelectQuadrant,
  onSelectItem,
}: MenuMatrixChartProps) {
  const visibleItems = useMemo(
    () =>
      selectedQuadrant === "all"
        ? items
        : items.filter((i) => i.quadrant === selectedQuadrant),
    [items, selectedQuadrant]
  );

  const maxRevenue = useMemo(
    () => Math.max(...items.map((i) => i.revenue), 1),
    [items]
  );

  const option = useMemo<EChartsOption>(() => {
    const opt: EChartsOption = {
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (rawParam: unknown) => {
          const idx = (rawParam as { dataIndex?: number }).dataIndex;
          if (idx === undefined || !visibleItems[idx]) return "";
          const item = visibleItems[idx];
          const meta = QUADRANT_META[item.quadrant];
          return [
            `<div style="margin-bottom:4px"><strong>${item.name}</strong> • <span style="color:${meta.hex};font-weight:700">${meta.label}</span></div>`,
            `<div>Vendas (90d): <strong>${item.units_sold.toLocaleString("pt-BR")} un.</strong></div>`,
            `<div>Sobra / unidade: <strong style="color:#34d399">${formatBRL(item.unit_contribution_margin)}</strong> (${formatPct(item.margin_pct)})</div>`,
            `<div>Lucro total (90d): <strong>${formatBRLCompact(item.total_contribution)}</strong></div>`,
            `<div style="margin-top:4px;color:#93c5fd">Toque na bolha para ver preço, preparo e ação</div>`,
          ].join("");
        },
      },
      grid: {
        top: 16,
        left: 8,
        right: 16,
        bottom: 28,
        containLabel: true,
      },
      xAxis: {
        type: "value",
        name: "Unidades vendidas (90d)",
        nameLocation: "middle",
        nameGap: 22,
        nameTextStyle: { color: "#64748b", fontSize: 10, fontWeight: 600 },
        splitNumber: 4,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: { color: "#64748b", fontSize: 10 },
      },
      yAxis: {
        type: "value",
        name: "Sobra/un.",
        nameTextStyle: { color: "#64748b", fontSize: 10, fontWeight: 600 },
        splitNumber: 4,
        splitLine: { lineStyle: { color: "#f1f5f9" } },
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisLabel: {
          color: "#64748b",
          fontSize: 10,
          formatter: (val: number) => `R$ ${val}`,
        },
      },
      series: [
        {
          name: "Cardápio",
          type: "scatter",
          cursor: "pointer",
          symbolSize: (_value: unknown, params: unknown) => {
            const idx = (params as { dataIndex?: number }).dataIndex;
            const item = idx !== undefined ? visibleItems[idx] : undefined;
            if (!item) return 18;
            const ratio = Math.sqrt(item.revenue / maxRevenue);
            return Math.round(14 + ratio * 24);
          },
          emphasis: {
            scale: 1.18,
            itemStyle: {
              shadowBlur: 10,
              shadowColor: "rgba(15, 23, 42, 0.25)",
            },
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: {
              type: "dashed",
              color: "#94a3b8",
              width: 1.2,
            },
            label: { show: false },
            data: [
              { xAxis: avgUnitsThreshold },
              { yAxis: avgUnitMarginThreshold },
            ],
          },
          data: visibleItems.map((item) => ({
            value: [item.units_sold, item.unit_contribution_margin],
            name: item.name,
            itemStyle: {
              color: QUADRANT_META[item.quadrant].hex,
              opacity: 0.85,
              borderColor: "#ffffff",
              borderWidth: 2,
            },
          })),
        },
      ],
    };
    return opt;
  }, [
    visibleItems,
    maxRevenue,
    avgUnitsThreshold,
    avgUnitMarginThreshold,
  ]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Mapa do Cardápio (volume × sobra por unidade)
          </h3>
          <p className="text-xs text-slate-500">
            Tamanho da bolha = receita. Toque em uma bolha para abrir o detalhe
            do item.
          </p>
        </div>
      </div>

      {/* FILTRO INTERATIVO POR QUADRANTE */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelectQuadrant("all")}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            selectedQuadrant === "all"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          Todos ({items.length})
        </button>

        {QUADRANT_ORDER.map((q) => {
          const meta = QUADRANT_META[q];
          const count = items.filter((i) => i.quadrant === q).length;
          const active = selectedQuadrant === q;
          return (
            <button
              key={q}
              type="button"
              onClick={() => onSelectQuadrant(active ? "all" : q)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? meta.activePillClass
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  active ? "bg-white" : meta.dotClass
                }`}
              />
              {meta.pluralLabel} ({count})
            </button>
          );
        })}
      </div>

      <div className="mt-2">
        <EChartBox
          option={option}
          className="h-64 w-full sm:h-72"
          onItemClick={(idx) => {
            const clicked = visibleItems[idx];
            if (clicked) onSelectItem(clicked);
          }}
        />
      </div>

      <p className="mt-1.5 text-[11px] text-slate-500">
        Linhas tracejadas marcam as médias do cardápio:{" "}
        <strong className="text-slate-700">
          {Math.round(avgUnitsThreshold).toLocaleString("pt-BR")} un.
        </strong>{" "}
        e{" "}
        <strong className="text-slate-700">
          {formatBRL(avgUnitMarginThreshold)}/un.
        </strong>
      </p>
    </section>
  );
}