import { useMemo, useState } from "react";
import type { HeatmapCell } from "../../types/dashboard";
import { formatMin, formatNum, formatPct } from "../../utils/format";

interface OperationsHeatmapProps {
  cells: HeatmapCell[];
}

type HeatmapMode = "prep" | "cancel";

function getCellTone(cell: HeatmapCell, mode: HeatmapMode): string {
  if (mode === "prep") {
    if (cell.avg_prep_min >= 22) return "bg-rose-600 text-white font-bold";
    if (cell.avg_prep_min >= 17) return "bg-amber-400 text-amber-950 font-bold";
    if (cell.avg_prep_min >= 14) return "bg-amber-100 text-amber-900 font-semibold";
    return "bg-emerald-50 text-emerald-900 font-medium";
  }

  if (cell.cancel_rate_pct >= 12) return "bg-rose-600 text-white font-bold";
  if (cell.cancel_rate_pct >= 7) return "bg-amber-400 text-amber-950 font-bold";
  if (cell.cancel_rate_pct >= 4) return "bg-amber-100 text-amber-900 font-semibold";
  return "bg-emerald-50 text-emerald-900 font-medium";
}

export function OperationsHeatmap({ cells }: OperationsHeatmapProps) {
  const [mode, setMode] = useState<HeatmapMode>("prep");
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const { weekdays, hours, cellMap } = useMemo(() => {
    const wdMap = new Map<number, string>();
    const hourSet = new Set<number>();
    const lookup = new Map<string, HeatmapCell>();

    for (const c of cells) {
      wdMap.set(c.weekday, c.weekday_label);
      hourSet.add(c.hour);
      lookup.set(`${c.weekday}-${c.hour}`, c);
    }

    const sortedWeekdays = Array.from(wdMap.entries()).sort((a, b) => a[0] - b[0]);
    const sortedHours = Array.from(hourSet).sort((a, b) => a - b);

    return { weekdays: sortedWeekdays, hours: sortedHours, cellMap: lookup };
  }, [cells]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Mapa de calor da cozinha (dia × hora)
          </h3>
          <p className="text-xs text-slate-500">
            Toque em qualquer horário para ver pedidos, preparo e cancelamentos.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold sm:w-auto">
          <button
            type="button"
            onClick={() => setMode("prep")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "prep"
                ? "bg-white text-lume-navy shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Preparo (min)
          </button>
          <button
            type="button"
            onClick={() => setMode("cancel")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "cancel"
                ? "bg-white text-lume-navy shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Cancelamento (%)
          </button>
        </div>
      </div>

      {/* GRADE RESPONSIVA SEM ESTOURAR 393px */}
      <div className="mt-3.5">
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: `36px repeat(${hours.length}, minmax(0, 1fr))`,
          }}
        >
          {/* Cabeçalho de horas */}
          <div />
          {hours.map((h) => (
            <div
              key={h}
              className="pb-1 text-center text-[10px] font-semibold text-slate-500"
            >
              {h}h
            </div>
          ))}

          {/* Linhas de dias */}
          {weekdays.map(([wd, label]) => (
            <div key={wd} className="contents">
              <div className="flex items-center text-[11px] font-bold text-slate-600">
                {label}
              </div>
              {hours.map((h) => {
                const cell = cellMap.get(`${wd}-${h}`);
                if (!cell) {
                  return (
                    <div
                      key={`${wd}-${h}`}
                      className="h-9 rounded-lg bg-slate-50"
                    />
                  );
                }

                const isSelected =
                  selectedCell?.weekday === cell.weekday &&
                  selectedCell?.hour === cell.hour;

                return (
                  <button
                    key={`${wd}-${h}`}
                    type="button"
                    onClick={() => setSelectedCell(cell)}
                    className={`flex h-9 items-center justify-center rounded-lg text-[11px] transition ${getCellTone(cell, mode)} ${
                      isSelected ? "ring-2 ring-slate-900 ring-offset-1" : ""
                    }`}
                  >
                    {mode === "prep"
                      ? `${Math.round(cell.avg_prep_min)}m`
                      : `${formatNum(cell.cancel_rate_pct, 0)}%`}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* LEGENDA COMPACTA */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-300" />
              Fluido
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
              Atenção
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
              Gargalo
            </span>
          </div>
          <span>Vermelho: Sex e Sáb (20h–21h)</span>
        </div>

        {/* DETALHE DA CÉLULA TOCADA */}
        {selectedCell && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <span>
              <strong className="text-slate-900">
                {selectedCell.weekday_label} às {selectedCell.hour}h:
              </strong>{" "}
              {selectedCell.orders} pedidos (90d)
            </span>
            <span className="text-[11px]">
              Preparo <strong>{formatMin(selectedCell.avg_prep_min)}</strong> •
              Cancel.{" "}
              <strong className="text-rose-700">
                {formatPct(selectedCell.cancel_rate_pct)}
              </strong>{" "}
              • Nota <strong>{formatNum(selectedCell.avg_rating, 2)}</strong>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}