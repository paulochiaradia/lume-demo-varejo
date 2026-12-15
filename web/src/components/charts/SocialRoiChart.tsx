import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { SocialActionMetric } from "../../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatDayMonth,
  formatNum,
  formatPct,
} from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface SocialRoiChartProps {
  actions: SocialActionMetric[];
  onSelectAction: (action: SocialActionMetric) => void;
}

function getRoiColor(multiple: number): { bar: string; label: string } {
  if (multiple >= 3) return { bar: "#059669", label: "#047857" };
  if (multiple >= 1) return { bar: "#004080", label: "#004080" };
  return { bar: "#e11d48", label: "#be123c" };
}

export function SocialRoiChart({
  actions,
  onSelectAction,
}: SocialRoiChartProps) {
  const option = useMemo<EChartsOption>(() => {
    const labels = actions.map(
      (a) => `${a.weekday_label}\n${formatDayMonth(a.date)}`
    );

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
          if (idx === undefined || !actions[idx]) return "";

          const a = actions[idx];
          return [
            `<div style="margin-bottom:4px"><strong>${a.title}</strong> (${formatDayMonth(a.date)})</div>`,
            `<div>Investido: <strong>${formatBRL(a.spend_brl)}</strong> • CPC: <strong>${formatBRL(a.cpc_brl)}</strong></div>`,
            `<div>Pedidos: <strong>${a.tracked_orders}</strong> (${formatPct(a.conversion_rate_pct)}) • Cupom: -${formatBRL(a.coupon_discount_total_brl)}</div>`,
            `<div>Margem após cupom: <strong style="color:#34d399">${formatBRL(a.contribution_generated_brl)}</strong> (${formatNum(a.roi_multiple, 1)}×)</div>`,
            `<div style="margin-top:4px;color:#93c5fd">Toque na barra para abrir funil e detalhes</div>`,
          ].join("");
        },
      },
      grid: {
        top: 26,
        left: 6,
        right: 8,
        bottom: 24,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: { color: "#475569", fontSize: 10, lineHeight: 14 },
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
          name: "Investido",
          type: "bar",
          barMaxWidth: 22,
          cursor: "pointer",
          itemStyle: { color: "#94a3b8", borderRadius: [5, 5, 0, 0] },
          data: actions.map((a) => a.spend_brl),
        },
        {
          name: "Margem após cupom",
          type: "bar",
          barMaxWidth: 22,
          cursor: "pointer",
          label: {
            show: true,
            position: "top",
            distance: 4,
            fontSize: 10,
            fontWeight: 700,
            formatter: (params: unknown) => {
              const idx = (params as { dataIndex?: number }).dataIndex;
              if (idx === undefined || !actions[idx]) return "";
              return `${formatNum(actions[idx].roi_multiple, 1)}×`;
            },
          },
          data: actions.map((a) => {
            const colors = getRoiColor(a.roi_multiple);
            return {
              value: a.contribution_generated_brl,
              itemStyle: {
                color: colors.bar,
                borderRadius: [5, 5, 0, 0],
              },
              label: {
                color: colors.label,
              },
            };
          }),
        },
      ],
    };
    return opt;
  }, [actions]);

  return (
    <div>
      {/* LEGENDA EXPLÍCITA DAS FAIXAS */}
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
          Investido
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
          Retorno ≥ 3×
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-lume-navy" />
          Retorno 1–3×
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
          Abaixo de 1×
        </span>
      </div>

      <EChartBox
        option={option}
        className="h-52 w-full sm:h-56"
        onItemClick={(idx) => {
          const clicked = actions[idx];
          if (clicked) onSelectAction(clicked);
        }}
      />
    </div>
  );
}