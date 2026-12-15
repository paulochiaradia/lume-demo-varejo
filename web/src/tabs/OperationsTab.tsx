import { AlertOctagon, Clock, Flame, Gauge, Star } from "lucide-react";
import { DelayImpactChart } from "../components/charts/DelayImpactChart";
import { OpsHeatmapChart } from "../components/charts/OpsHeatmapChart";
import type { OperationsSection } from "../types/dashboard";
import { formatBRL, formatPct } from "../utils/format";

interface OperationsTabProps {
  operations: OperationsSection;
}

export function OperationsTab({ operations }: OperationsTabProps) {
  const cancelMultiplier =
    operations.offpeak_cancel_rate_pct > 0
      ? operations.peak_cancel_rate_pct / operations.offpeak_cancel_rate_pct
      : 0;

  return (
    <div className="space-y-6">
      {/* KPIS OPERACIONAIS */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-lume-navy" />
            Preparo Médio Geral
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {operations.avg_prep_min.toFixed(1).replace(".", ",")} min
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            P90 (10% mais lentos):{" "}
            <strong>
              {operations.p90_prep_min.toFixed(1).replace(".", ",")} min
            </strong>
          </p>
        </article>

        <article className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
            <Flame className="h-3.5 w-3.5" />
            Preparo no Pico (Sex/Sáb)
          </div>
          <p className="mt-2 text-xl font-bold text-rose-700">
            {operations.peak_avg_prep_min.toFixed(1).replace(".", ",")} min
          </p>
          <p className="mt-1 text-[11px] text-rose-600">
            Janela crítica entre 20h e 21h59
          </p>
        </article>

        <article className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
            <AlertOctagon className="h-3.5 w-3.5" />
            Cancelamento no Pico
          </div>
          <p className="mt-2 text-xl font-bold text-rose-700">
            {formatPct(operations.peak_cancel_rate_pct)}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">
            {cancelMultiplier.toFixed(1).replace(".", ",")}x maior que fora de
            pico ({formatPct(operations.offpeak_cancel_rate_pct)})
          </p>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Gauge className="h-3.5 w-3.5 text-amber-600" />
            Receita Perdida no Pico
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatBRL(operations.peak_lost_revenue_brl)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Pedidos cancelados em sex/sáb (90d)
          </p>
        </article>

        <article className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs lg:col-span-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Star className="h-3.5 w-3.5 text-amber-500" />
            Avaliação Média
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {operations.avg_rating.toFixed(2).replace(".", ",")} / 5
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Sensível a atrasos &gt; 45 min
          </p>
        </article>
      </section>

      {/* HEATMAP + CURVA DE IMPACTO */}
      <div className="grid gap-6 lg:grid-cols-2">
        <OpsHeatmapChart cells={operations.heatmap} />
        <DelayImpactChart buckets={operations.delay_impact} />
      </div>

      {/* ITENS GARGALO NA CHAPA */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Itens que mais travam a cozinha no horário de pico
          </h3>
          <p className="text-xs text-slate-500">
            Participação de cada item nos pedidos de sexta e sábado cujo preparo
            ultrapassou 22 minutos.
          </p>
        </div>

        <div className="space-y-3">
          {operations.bottleneck_items.map((item) => (
            <div
              key={item.item_id}
              className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div>
                  <span className="font-semibold text-slate-900">
                    {item.name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    Tempo base: {item.prep_time_min} min • {item.peak_orders}{" "}
                    pedidos no pico
                  </span>
                </div>
                <span className="font-bold text-rose-700">
                  {formatPct(item.share_of_delayed_orders_pct)} dos atrasos
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-rose-600"
                  style={{
                    width: `${Math.min(100, item.share_of_delayed_orders_pct)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}