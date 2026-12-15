import { useState } from "react";
import {
  Calculator,
  CalendarDays,
  Check,
  Copy,
  Link2,
  MapPin,
  Megaphone,
  Sparkles,
  Tag,
} from "lucide-react";
import { WeekdayCapacityChart } from "../components/charts/WeekdayCapacityChart";
import type { CampaignSection } from "../types/dashboard";
import {
  formatBRL,
  formatBRLCompact,
  formatBRLZero,
  formatNum,
  formatPct,
} from "../utils/format";

interface CampaignTabProps {
  campaign: CampaignSection;
}

export function CampaignTab({ campaign }: CampaignTabProps) {
  const {
    weekday_capacity,
    mon_tue_to_wed_benchmark: bench,
    puzzle_hero_items,
    recommended_campaigns,
    roi_defaults,
  } = campaign;

  const [extraOrders, setExtraOrders] = useState<number>(
    roi_defaults.default_extra_orders_per_month
  );
  const [campaignCost, setCampaignCost] = useState<number>(
    roi_defaults.default_campaign_cost_brl
  );
  const [newDemandSharePct, setNewDemandSharePct] = useState<number>(70);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const newOrders = Math.round(extraOrders * (newDemandSharePct / 100));
  const migratedOrders = extraOrders - newOrders;

  const newOrdersContrib =
    newOrders * roi_defaults.whatsapp_avg_contribution_per_order_brl;
  const migratedOrdersContrib =
    migratedOrders * roi_defaults.whatsapp_incremental_contribution_per_order_brl;

  const grossIncrementalContrib = newOrdersContrib + migratedOrdersContrib;
  const netCampaignResult = grossIncrementalContrib - campaignCost;
  const roiPct =
    campaignCost > 0 ? (netCampaignResult / campaignCost) * 100 : 0;
  const returnMultiple =
    campaignCost > 0 ? grossIncrementalContrib / campaignCost : 0;

  const blendedContribPerOrder =
    extraOrders > 0
      ? grossIncrementalContrib / extraOrders
      : roi_defaults.whatsapp_avg_contribution_per_order_brl;
  const breakEvenOrders =
    blendedContribPerOrder > 0
      ? Math.ceil(campaignCost / blendedContribPerOrder)
      : 0;

  function handleCopy(key: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="space-y-6">
      {/* BANNER DA PROPOSTA DE PARCERIA */}
      <section className="rounded-2xl bg-lume-navy p-5 text-white shadow-sm sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-100">
          <Megaphone className="h-3.5 w-3.5" />
          Parceria Inteligência Comercial + Influência Local
        </div>
        <div className="mt-2 grid gap-4 lg:grid-cols-3 lg:items-end">
          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Campanha orientada a dados: tráfego de segunda a quarta direto
              para o WhatsApp próprio
            </h2>
            <p className="mt-1.5 text-xs text-blue-100 sm:text-sm">
              Segunda ({formatBRLCompact(bench.mon_avg_revenue_brl)}/dia) e
              terça ({formatBRLCompact(bench.tue_avg_revenue_brl)}/dia) vendem
              metade de sábado ({formatBRLCompact(bench.sat_avg_revenue_brl)}
              /dia). Só elevar seg/ter ao nível de quarta (
              {formatBRLCompact(bench.wed_avg_revenue_brl)}/dia) soma{" "}
              <strong className="text-emerald-300">
                +{formatBRLCompact(bench.extra_monthly_revenue_brl)}/mês em
                receita
              </strong>{" "}
              (
              <strong className="text-emerald-300">
                +{formatBRLCompact(bench.extra_monthly_contribution_brl)}/mês em
                contribuição
              </strong>
              ).
            </p>
          </div>

          <div className="rounded-xl bg-white/10 p-4 backdrop-blur">
            <span className="block text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
              Vantagem do Canal Próprio
            </span>
            <p className="mt-1 text-2xl font-bold text-emerald-300">
              +{formatBRL(roi_defaults.whatsapp_incremental_contribution_per_order_brl)}
              <span className="text-xs font-normal text-blue-100">
                {" "}
                / pedido
              </span>
            </p>
            <p className="mt-1 text-[11px] text-blue-100">
              WhatsApp ({formatBRL(roi_defaults.whatsapp_avg_contribution_per_order_brl)})
              vs. iFood ({formatBRL(roi_defaults.ifood_avg_contribution_per_order_brl)})
            </p>
          </div>
        </div>
      </section>

      {/* CAPACIDADE POR DIA DA SEMANA */}
      <WeekdayCapacityChart days={weekday_capacity} />

      {/* CAMPANHAS RECOMENDADAS (DIA + BAIRRO + ITEM + CUPOM) */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            3 Campanhas Prontas para Rodar com Cupom Rastreável
          </h3>
          <span className="text-xs text-slate-500">
            Todas direcionam para o WhatsApp próprio, fora do gargalo de sex/sáb
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {recommended_campaigns.map((camp) => (
            <article
              key={camp.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-200">
                    <CalendarDays className="h-3 w-3" />
                    {camp.target_days}
                  </span>
                  <span className="text-xs font-bold text-lume-emerald">
                    +{formatBRLCompact(camp.estimated_monthly_contribution_brl)}
                    /mês
                  </span>
                </div>

                <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                  {camp.title}
                </h4>

                <div className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-lume-navy" />
                    <span>
                      <strong>Bairro-alvo:</strong> {camp.target_neighborhood}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>
                      <strong>Itens hero:</strong> {camp.hero_items.join(" + ")}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>
                      <strong>Cupom:</strong>{" "}
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-lume-navy">
                        {camp.coupon_code}
                      </code>
                    </span>
                  </p>
                </div>

                <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                  {camp.rationale}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                <span>Meta: {camp.target_monthly_orders} pedidos/mês</span>
                <span className="font-mono text-slate-400">
                  utm={camp.utm_campaign}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ITENS PUZZLE PARA CONTEÚDO DO INFLUENCIADOR */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-lume-graphite uppercase tracking-wide">
            Vitrine de Itens “Quebra-Cabeça” (Alta Margem + Baixo Giro)
          </h3>
          <p className="text-xs text-slate-500">
            Produtos com rentabilidade excelente que precisam apenas de
            visibilidade em vídeo curto e stories para virar estrelas.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {puzzle_hero_items.map((item) => (
            <article
              key={item.item_id}
              className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5"
            >
              <span className="text-[10px] font-semibold text-lume-navy uppercase">
                {item.category}
              </span>
              <h4 className="mt-0.5 text-sm font-bold text-slate-900">
                {item.name}
              </h4>
              <div className="mt-2 flex items-baseline justify-between text-xs">
                <span className="font-bold text-lume-emerald">
                  {formatBRL(item.unit_contribution_margin)}/un
                </span>
                <span className="font-semibold text-slate-600">
                  Margem {formatPct(item.margin_pct)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Apenas {item.units_sold.toLocaleString("pt-BR")} un. em 90d
              </p>
              <p className="mt-2 border-t border-blue-100 pt-2 text-[11px] text-slate-700">
                {item.suggested_angle}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* CALCULADORA DE ROI + ATRIBUIÇÃO POR CUPOM/UTM */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-lume-navy">
            <Calculator className="h-3.5 w-3.5" />
            Calculadora de ROI da Ação
          </div>
          <h3 className="mt-2 text-base font-bold text-slate-900">
            Simule o retorno mensal da parceria com o influenciador
          </h3>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs sm:text-sm">
                <label
                  htmlFor="camp-orders"
                  className="font-medium text-slate-700"
                >
                  Pedidos atribuídos via WhatsApp / mês
                </label>
                <strong className="text-lume-navy">
                  {extraOrders} pedidos/mês
                </strong>
              </div>
              <input
                id="camp-orders"
                type="range"
                min={20}
                max={300}
                step={10}
                value={extraOrders}
                onChange={(e) => setExtraOrders(Number(e.target.value))}
                className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs sm:text-sm">
                <label
                  htmlFor="camp-cost"
                  className="font-medium text-slate-700"
                >
                  Custo da ação (cachê + tráfego + degustação)
                </label>
                <strong className="text-lume-navy">
                  {formatBRLZero(campaignCost)}
                </strong>
              </div>
              <input
                id="camp-cost"
                type="range"
                min={300}
                max={5000}
                step={100}
                value={campaignCost}
                onChange={(e) => setCampaignCost(Number(e.target.value))}
                className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs sm:text-sm">
                <label
                  htmlFor="camp-mix"
                  className="font-medium text-slate-700"
                >
                  Origem dos pedidos ({newDemandSharePct}% novos seg–qua /{" "}
                  {100 - newDemandSharePct}% migrados do iFood)
                </label>
                <strong className="text-slate-700">
                  {newOrders} novos • {migratedOrders} migrados
                </strong>
              </div>
              <input
                id="camp-mix"
                type="range"
                min={0}
                max={100}
                step={10}
                value={newDemandSharePct}
                onChange={(e) => setNewDemandSharePct(Number(e.target.value))}
                className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="block text-[11px] text-slate-500">
                Contribuição gerada
              </span>
              <strong className="mt-0.5 block text-sm font-bold text-slate-900">
                {formatBRL(grossIncrementalContrib)}
              </strong>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <span className="block text-[11px] text-emerald-700">
                Resultado líquido
              </span>
              <strong
                className={`mt-0.5 block text-sm font-bold ${
                  netCampaignResult >= 0 ? "text-emerald-800" : "text-rose-700"
                }`}
              >
                {netCampaignResult >= 0 ? "+" : ""}
                {formatBRL(netCampaignResult)}
              </strong>
            </div>
            <div className="rounded-lg bg-blue-50 p-3">
              <span className="block text-[11px] text-lume-navy">
                ROI / Múltiplo
              </span>
              <strong className="mt-0.5 block text-sm font-bold text-lume-navy">
                {formatNum(roiPct, 0)}% ({formatNum(returnMultiple, 1)}×)
              </strong>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <span className="block text-[11px] text-slate-500">
                Ponto de equilíbrio
              </span>
              <strong className="mt-0.5 block text-sm font-bold text-slate-900">
                {breakEvenOrders} pedidos
              </strong>
            </div>
          </div>
        </section>

        {/* BLOCO DE ATRIBUIÇÃO: CUPOM & UTM */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <Link2 className="h-3.5 w-3.5" />
              Resultado Atribuído ao Influenciador
            </div>
            <h3 className="mt-2 text-base font-bold text-slate-900">
              Rastreamento ponta a ponta (sem achismo)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Em vez de cobrar apenas por visualizações, o painel mede pedidos
              reais, margem de contribuição e recompra originados pelo criador.
            </p>

            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">
                    Cupom Exclusivo (WhatsApp)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("coupon", roi_defaults.sample_coupon_code)
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-lume-navy hover:underline"
                  >
                    {copiedKey === "coupon" ? (
                      <>
                        <Check className="h-3 w-3" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copiar
                      </>
                    )}
                  </button>
                </div>
                <code className="mt-1 block font-mono text-sm font-bold text-lume-navy">
                  {roi_defaults.sample_coupon_code}
                </code>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">
                    Link WhatsApp + UTM para Stories
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy("utm", roi_defaults.sample_utm_link)
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-lume-navy hover:underline"
                  >
                    {copiedKey === "utm" ? (
                      <>
                        <Check className="h-3 w-3" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copiar
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 break-all font-mono text-[11px] text-slate-600">
                  {roi_defaults.sample_utm_link}
                </p>
              </div>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <li>• <strong>1. Clique:</strong> UTM registra origem (stories/reel) e dia.</li>
            <li>• <strong>2. Pedido:</strong> Cupom amarra o carrinho no WhatsApp/PDV.</li>
            <li>• <strong>3. Fechamento:</strong> Relatório mensal prova margem líquida e ROI.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}