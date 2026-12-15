import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import type { HeatmapCell } from "../../types/dashboard";
import { formatPct } from "../../utils/format";
import { EChartBox } from "./EChartBox";

interface OpsHeatmapChartProps {
  cells: HeatmapCell[];
}

type HeatmapMetric = "prep" | "cancel";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function OpsHeatmapChart({ cells }: OpsHeatmapChartProps) {
  const [metric, setMetric] = useState<HeatmapMetric>("prep");

  const option = useMemo<EChartsOption>(() => {
    const hours = Array.from(new Set(cells.map((c) => c.hour))).sort(
      (a, b) => a - b
    );
    const hourLabels = hours.map((h) => `${h}h`);
    const cellMap = new Map<string, HeatmapCell>();
    cells.forEach((c) => cellMap.set(`${c.weekday}-${c.hour}`, c));

    const data: [number, number, number][] = cells.map((c) => {
      const xIdx = hours.indexOf(c.hour);
      const yIdx = c.weekday;
      const val = metric === "prep" ? c.avg_prep_min : c.cancel_rate_pct;
      return [xIdx, yIdx, val];
    });

    const maxVal = Math.max(
      ...data.map((d) => d[2]),
      metric === "prep" ? 28 : 15
    );

    return {
      tooltip: {
        position: "top",
        backgroundColor: "#0f172a",
        borderColor: "#1e293b",
        textStyle: { color: "#f8fafc", fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as { value?: unknown };
          const arr = Array.isArray(p.value) ? p.value : [];
          const hour = hours[Number(arr[0])];
          const wd = Number(arr[1]);
          const cell = cellMap.get(`${wd}-${hour}`);
          if (!cell) return "";

          const alertTag = cell.is_bottleneck
            ? '<span style="color:#fb7185;font-weight:600"> • Gargalo</span>'
            : "";

          return [
            `<div style="margin-bottom:4px"><strong>${cell.weekday_label} às ${cell.hour}h</strong>${alertTag}</div>`,
            `<div>Pedidos (90d): <strong>${cell.orders}</strong></div>`,
            `<div>Preparo médio: <strong>${cell.avg_prep_min.toFixed(1).replace(".", ",")} min</strong></div>`,
            `<div>Entrega média: <strong>${cell.avg_delivery_min.toFixed(1).replace(".", ",")} min</strong></div>`,
            `<div>Cancelamento: <strong style="color:#fbbf24">${formatPct(cell.cancel_rate_pct)}</strong></div>`,
            `<div>Avaliação média: <strong>${cell.avg_rating.toFixed(2).replace(".", ",")} / 5</strong></div>`,
          ].join("");
        },
      },
      grid: {
        top: 12,
        left: 8,
        right: 16,
        bottom: 52,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: hourLabels,
        splitArea: { show: true },
        axisLabel: { color: "#475569", fontSize: 11 },
      },
      yAxis: {
        type: "category",
        data: WEEKDAYS,
        inverse: true,
        splitArea: { show: true },
        axisLabel: { color: "#475569", fontSize: 11 },
      },
      visualMap: {
        min: metric === "prep" ? 10 : 0,
        max: Number(maxVal.toFixed(1)),
        calculable: false,
        orient: "horizontal",
        left: "center",
        bottom: 4,
        itemWidth: 12,
        itemHeight: 140,
        textStyle: { color: "#64748b", fontSize: 11 },
        inRange: {
          color: ["#ecfdf5", "#fef3c7", "#f59e0b", "#e11d48"],
        },
      },
      series: [
        {
          name: metric === "prep" ? "Preparo (min)" : "Cancelamento (%)",
          type: "heatmap",
          data,
          label: {
            show: true,
            fontSize: 11,
            fontWeight: 600,
            color: "#0f172a",
            formatter: (params: unknown) => {
              const p = params as { value?: unknown };
              const val = Array.isArray(p.value) ? Number(p.value[2]) : 0;
              return metric === "prep"
                ? `${val.toFixed(0)}m`
                : `${val.toFixed(1)}%`;
            },
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 8,
              shadowColor: "rgba(15, 23, 42, 0.25)",
            },
          },
        },
      ],
    };
  }, [cells, metric]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Mapa de Calor Operacional (Dia × Hora)
          </h3>
          <p className="text-xs text-slate-500">
            Identifica exatamente em quais janelas a cozinha congestiona e gera cancelamentos.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMetric("prep")}
            className={`rounded-md px-2.5 py-1 transition ${
              metric === "prep"
                ? "bg-white text-lume-navy shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Preparo (min)
          </button>
          <button
            type="button"
            onClick={() => setMetric("cancel")}
            className={`rounded-md px-2.5 py-1 transition ${
              metric === "cancel"
                ? "bg-white text-lume-navy shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Cancelamento (%)
          </button>
        </div>
      </div>

      <EChartBox option={option} className="h-80 w-full" />
    </section>
  );
}