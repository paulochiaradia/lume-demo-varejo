import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Gauge,
  Link2,
  MapPin,
  Megaphone,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  UserPlus,
} from "lucide-react";
import { ActionDetailSheet } from "../components/campaign/ActionDetailSheet";
import { SocialRoiChart } from "../components/charts/SocialRoiChart";
import { WeekdayCapacityChart } from "../components/charts/WeekdayCapacityChart";
import type {
  CampaignOwnerRole,
  CampaignSection,
  SocialActionMetric,
} from "../types/dashboard";
import {
  calculateCampaignSimulation,
  formatReturnPerRealSentence,
} from "../utils/campaignFormulas";
import {
  formatBRL,
  formatBRLCompact,
  formatBRLZero,
  formatDayMonth,
  formatNum,
  formatPct,
} from "../utils/format";

interface CampaignTabProps {
  campaign: CampaignSection;
}

const OWNER_BADGE: Record<CampaignOwnerRole, string> = {
  Influenciador: "bg-blue-50 text-lume-navy border-blue-200",
  Restaurante: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Lume: "bg-slate-100 text-slate-700 border-slate-200",
};

export function CampaignTab({ campaign }: CampaignTabProps) {
  const {
    weekday_capacity,
    mon_tue_to_wed_benchmark: bench,
    capacity_ceiling: ceiling,
    recommended_campaigns,
    calendar_weeks,
    roi_defaults,
    attribution_summary: attr,
    past_actions,
  } = campaign;

  // Sliders principais
  const [trackedOrders, setTrackedOrders] = useState<number>(
    roi_defaults.default_extra_orders_per_month
  );
  const [fixedCostBrl, setFixedCostBrl] = useState<number>(
    roi_defaults.default_campaign_cost_brl
  );
  const [commissionPerOrderBrl, setCommissionPerOrderBrl] = useState<number>(
    roi_defaults.default_commission_per_order_brl
  );

  // Premissas recolhíveis
  const [showPremises, setShowPremises] = useState<boolean>(false);
  const [couponDiscountPct, setCouponDiscountPct] = useState<number>(
    roi_defaults.default_coupon_discount_pct
  );
  const [organicSharePct, setOrganicSharePct] = useState<number>(
    roi_defaults.default_organic_share_pct
  );
  const [migratedSharePct, setMigratedSharePct] = useState<number>(
    roi_defaults.default_migrated_share_pct
  );

  // Interações
  const [selectedAction, setSelectedAction] =
    useState<SocialActionMetric | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sim = useMemo(
    () =>
      calculateCampaignSimulation(
        {
          trackedOrders,
          fixedCostBrl,
          commissionPerOrderBrl,
          couponDiscountPct,
          organicSharePct,
          migratedSharePct,
        },
        roi_defaults
      ),
    [
      trackedOrders,
      fixedCostBrl,
      commissionPerOrderBrl,
      couponDiscountPct,
      organicSharePct,
      migratedSharePct,
      roi_defaults,
    ]
  );

  function showToast(message: string) {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === message ? null : prev));
    }, 2200);
  }

  function handleCopy(key: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    showToast("Copiado!");
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. HERO (SEM PROMESSAS, SEM REPETIÇÃO) */}
      <section className="rounded-3xl bg-gradient-to-br from-lume-navy to-lume-navy-dark p-5 text-white shadow-sm sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-blue-100">
          <Megaphone className="h-3.5 w-3.5" />
          Marketing, Parceiros & Atribuição
        </div>

        <h2 className="mt-2.5 text-lg leading-snug font-bold tracking-tight sm:text-2xl">
          Plano de divulgação seg–qua direto para o WhatsApp próprio
        </h2>
        <p className="mt-1.5 text-xs text-blue-100 sm:text-sm">
          Direciona verba para os horários de folga da cozinha, descontando
          cupom e comissão para medir a margem de contribuição no caixa.
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <span className="block text-[11px] text-blue-200">
              Diferença no WhatsApp
            </span>
            <strong className="mt-0.5 block text-lg font-extrabold text-emerald-300 sm:text-xl">
              +
              {formatBRL(
                roi_defaults.whatsapp_incremental_contribution_per_order_brl
              )}
              <span className="text-xs font-normal text-blue-100">
                {" "}
                / pedido
              </span>
            </strong>
            <span className="text-[11px] text-blue-200/90">
              sobra{" "}
              {formatBRL(roi_defaults.whatsapp_avg_contribution_per_order_brl)}{" "}
              vs. {formatBRL(roi_defaults.ifood_avg_contribution_per_order_brl)}
            </span>
          </div>

          <div className="rounded-2xl bg-white/10 p-3">
            <span className="block text-[11px] text-blue-200">
              Teto seguro (Seg–Qua)
            </span>
            <strong className="mt-0.5 block text-lg font-extrabold text-emerald-300 sm:text-xl">
              +{ceiling.max_extra_orders_per_hour} ped./hora
            </strong>
            <span className="text-[11px] text-blue-200/90">
              até {ceiling.max_extra_orders_per_night} extras/noite (preparo ≤{" "}
              {formatNum(ceiling.safe_prep_threshold_min, 0)} min)
            </span>
          </div>
        </div>
      </section>

      {/* 2. QUANDO DIVULGAR + TETO DA CAMPANHA */}
      <div className="space-y-3">
        <WeekdayCapacityChart days={weekday_capacity} />

        <section className="rounded-2xl border border-emerald-200/90 bg-emerald-50/60 p-4">
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Gauge className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Teto da campanha (calculado pelo mapa de calor)
                </h3>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 shadow-2xs">
                  +{ceiling.max_extra_orders_per_hour} pedidos/hora • até{" "}
                  {ceiling.max_extra_orders_per_week}/semana
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                {ceiling.coupon_validity_rule} Levar segunda e terça ao patamar
                de quarta soma{" "}
                <strong className="text-emerald-800">
                  {formatBRLCompact(bench.extra_monthly_contribution_brl)}/mês
                </strong>{" "}
                em margem de contribuição, sem sobrecarregar sexta e sábado.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 3. CAMPANHAS PRONTAS (ÚNICO CARROSSEL) + CALENDÁRIO DE 4 SEMANAS */}
      <section className="space-y-4">
        <div>
          <div className="mb-2 flex items-baseline justify-between px-0.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                3 Campanhas prontas (Seg–Qua)
              </h3>
              <p className="text-xs text-slate-500">
                Estimativa já descontando cupom de{" "}
                {formatPct(roi_defaults.default_coupon_discount_pct, 0)} no
                WhatsApp próprio.
              </p>
            </div>
            <span className="shrink-0 text-[11px] text-slate-500 lg:hidden">
              Deslize →
            </span>
          </div>

          <div className="no-scrollbar -mx-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3.5 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
            {recommended_campaigns.map((camp) => {
              const copyId = `camp-${camp.id}`;
              return (
                <article
                  key={camp.id}
                  className="flex w-[86%] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:w-[340px] lg:w-auto"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CalendarDays className="h-3 w-3" />
                        {camp.target_days}
                      </span>
                      <span className="text-xs font-extrabold text-lume-emerald">
                        ~{formatBRLCompact(camp.estimated_monthly_contribution_brl)}
                        /mês
                      </span>
                    </div>

                    <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                      {camp.title}
                    </h4>
                    <p className="text-[11px] font-medium text-lume-navy">
                      {camp.format_label} • {camp.valid_window}
                    </p>

                    <div className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-lume-navy" />
                        <span>
                          <strong>Bairro:</strong> {camp.target_neighborhood}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          <strong>Itens:</strong> {camp.hero_items.join(" + ")}
                        </span>
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="flex items-center gap-1.5">
                          <Tag className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          <span>
                            <strong>Cupom:</strong>{" "}
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-lume-navy">
                              {camp.coupon_code}
                            </code>
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(copyId, camp.coupon_code)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-lume-navy hover:bg-slate-200"
                        >
                          {copiedKey === copyId ? (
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
                    </div>

                    {/* RESPONSÁVEIS */}
                    <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                      {camp.owners.map((role) => (
                        <div
                          key={`${camp.id}-${role.owner}`}
                          className="flex items-start gap-2 text-[11px]"
                        >
                          <span
                            className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${OWNER_BADGE[role.owner]}`}
                          >
                            {role.owner}
                          </span>
                          <span className="leading-snug text-slate-600">
                            {role.responsibility}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                    <span>Meta: {camp.target_monthly_orders} pedidos/mês</span>
                    <span>Válido só em {camp.target_days}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* CALENDÁRIO COMPACTO DE 4 SEMANAS (SEG | TER | QUA) */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Calendário de 4 semanas (Seg–Qua)
              </h3>
              <p className="text-xs text-slate-500">
                Cadência sugerida de execução, alternando divulgação, atendimento
                e revisão de margem.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-lume-navy">
                Influenciador
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                Restaurante
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-slate-700">
                Lume
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {calendar_weeks.map((wk) => (
              <div
                key={wk.week_number}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
              >
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-lume-navy">
                    Semana {wk.week_number}
                  </span>
                  <span className="truncate text-[11px] text-slate-500">
                    {wk.theme}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {wk.slots.map((slot) => (
                    <div
                      key={`${wk.week_number}-${slot.weekday_label}`}
                      className="rounded-lg border border-slate-200/80 bg-white p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          {slot.weekday_label}
                        </span>
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-semibold border ${OWNER_BADGE[slot.owner]}`}
                        >
                          {slot.owner === "Influenciador"
                            ? "Infl."
                            : slot.owner === "Restaurante"
                              ? "Loja"
                              : "Lume"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-tight font-semibold text-slate-900">
                        {slot.campaign_short_title}
                      </p>
                      <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                        {slot.format_short}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </section>

      {/* 4. SIMULADOR DE RETORNO (RESTAURANTE VS INFLUENCIADOR + ALERTA NEGATIVO) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-lume-navy">
          <Calculator className="h-3.5 w-3.5" />
          Simulador de margem da campanha
        </div>
        <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">
          Quanto sobra para o restaurante e quanto recebe o influenciador?
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {formatReturnPerRealSentence(
            sim.returnPerRealInvested,
            couponDiscountPct
          )}
        </p>

        {/* 3 CONTROLES PRINCIPAIS */}
        <div className="mt-4 space-y-4">
          <div>
            <div className="flex justify-between text-xs sm:text-sm">
              <label
                htmlFor="sim-orders"
                className="font-medium text-slate-700"
              >
                Pedidos rastreados no mês (cupom)
              </label>
              <strong className="text-lume-navy">
                {trackedOrders} pedidos
              </strong>
            </div>
            <input
              id="sim-orders"
              type="range"
              min={20}
              max={300}
              step={10}
              value={trackedOrders}
              onChange={(e) => setTrackedOrders(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs sm:text-sm">
              <label
                htmlFor="sim-fixed"
                className="font-medium text-slate-700"
              >
                Valor fixo da ação (cachê / pacote)
              </label>
              <strong className="text-lume-navy">
                {formatBRLZero(fixedCostBrl)}
              </strong>
            </div>
            <input
              id="sim-fixed"
              type="range"
              min={0}
              max={4000}
              step={100}
              value={fixedCostBrl}
              onChange={(e) => setFixedCostBrl(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs sm:text-sm">
              <label
                htmlFor="sim-comm"
                className="font-medium text-slate-700"
              >
                Comissão ao influenciador por pedido
              </label>
              <strong className="text-lume-navy">
                {formatBRL(commissionPerOrderBrl)} / pedido
              </strong>
            </div>
            <input
              id="sim-comm"
              type="range"
              min={0}
              max={15}
              step={1}
              value={commissionPerOrderBrl}
              onChange={(e) => setCommissionPerOrderBrl(Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600"
            />
          </div>
        </div>

        {/* PREMISSAS RECOLHÍVEIS (CUPOM, ORGÂNICOS E MIGRAÇÃO) */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowPremises((v) => !v)}
            className="flex w-full items-center justify-between text-xs font-semibold text-lume-navy"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Ajustar premissas (cupom {formatPct(couponDiscountPct, 0)},
              orgânicos {formatPct(organicSharePct, 0)}, migrados{" "}
              {formatPct(sim.effectiveMigratedSharePct, 0)})
            </span>
            {showPremises ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showPremises && (
            <div className="mt-3 space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div>
                <div className="flex justify-between text-xs">
                  <label
                    htmlFor="sim-coupon"
                    className="font-medium text-slate-700"
                  >
                    Desconto do cupom (deduzido da margem)
                  </label>
                  <strong className="text-slate-900">
                    {formatPct(couponDiscountPct, 0)} (-
                    {formatBRLCompact(sim.couponDiscountTotalBrl)})
                  </strong>
                </div>
                <input
                  id="sim-coupon"
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={couponDiscountPct}
                  onChange={(e) => setCouponDiscountPct(Number(e.target.value))}
                  className="mt-1 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-amber-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label
                    htmlFor="sim-organic"
                    className="font-medium text-slate-700"
                  >
                    Já pediriam no WhatsApp sem a ação (canibalização)
                  </label>
                  <strong className="text-slate-900">
                    {formatPct(organicSharePct, 0)} ({sim.organicOrders} ped.)
                  </strong>
                </div>
                <input
                  id="sim-organic"
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={organicSharePct}
                  onChange={(e) => setOrganicSharePct(Number(e.target.value))}
                  className="mt-1 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-rose-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label
                    htmlFor="sim-migrated"
                    className="font-medium text-slate-700"
                  >
                    Migrados do iFood (ganho só de diferença de canal)
                  </label>
                  <strong className="text-slate-900">
                    {formatPct(sim.effectiveMigratedSharePct, 0)} (
                    {sim.migratedOrders} ped.)
                  </strong>
                </div>
                <input
                  id="sim-migrated"
                  type="range"
                  min={0}
                  max={Math.max(0, 100 - organicSharePct)}
                  step={5}
                  value={sim.effectiveMigratedSharePct}
                  onChange={(e) => setMigratedSharePct(Number(e.target.value))}
                  className="mt-1 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-lume-navy"
                />
              </div>

              <p className="text-[11px] text-slate-500">
                Composição simulada: <strong>{sim.newOrders} novos</strong>{" "}
                ({formatPct(sim.newSharePct, 0)}) •{" "}
                <strong>{sim.migratedOrders} migrados do iFood</strong> •{" "}
                <strong>{sim.organicOrders} já viriam</strong> (custo puro de
                cupom + comissão).
              </p>
            </div>
          )}
        </div>

        {/* ALERTA VISUAL OBRIGATÓRIO SE NEGATIVO */}
        {sim.hasNegativeAlert && sim.alertReason && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <strong className="block font-bold text-rose-800">
                Atenção: operação no vermelho neste cenário
              </strong>
              <p className="mt-0.5 leading-relaxed">{sim.alertReason}</p>
            </div>
          </div>
        )}

        {/* GANHO DO RESTAURANTE VS GANHO DO INFLUENCIADOR + BREAK-EVEN */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div
            className={`rounded-2xl border p-3.5 ${
              sim.restaurantNetContributionBrl >= 0
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-rose-300 bg-rose-50"
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Store className="h-3.5 w-3.5 text-emerald-700" />
                Ganho do restaurante (líquido)
              </span>
              <span className="text-[11px] font-bold text-slate-600">
                {formatNum(sim.returnPerRealInvested, 1)}×
              </span>
            </div>
            <p
              className={`mt-1 text-xl font-extrabold ${
                sim.restaurantNetContributionBrl >= 0
                  ? "text-emerald-800"
                  : "text-rose-700"
              }`}
            >
              {sim.restaurantNetContributionBrl >= 0 ? "+" : ""}
              {formatBRL(sim.restaurantNetContributionBrl)}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Margem após cupom: {formatBRL(sim.contributionAfterCouponBrl)} •
              cupom: -{formatBRL(sim.couponDiscountTotalBrl)}
            </p>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Megaphone className="h-3.5 w-3.5 text-lume-navy" />
                Ganho do influenciador
              </span>
              <span className="text-[11px] font-semibold text-lume-navy">
                fixo + comissão
              </span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-lume-navy">
              {formatBRL(sim.influencerEarningsBrl)}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Fixo {formatBRLZero(fixedCostBrl)} + comissão{" "}
              {formatBRL(sim.commissionTotalBrl)} ({trackedOrders} ×{" "}
              {formatBRL(commissionPerOrderBrl)})
            </p>
          </div>
        </div>

        {/* BREAK-EVEN */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
          <span className="text-slate-600">
            Ponto de equilíbrio (break-even):
          </span>
          {sim.breakEvenOrders !== null ? (
            <strong className="text-slate-900">
              {sim.breakEvenOrders} pedidos/mês{" "}
              <span className="font-normal text-slate-500">
                (margem líquida/ped.: {formatBRL(sim.unitNetBeforeFixedBrl)})
              </span>
            </strong>
          ) : (
            <strong className="text-rose-700">
              Inviável com as premissas atuais
            </strong>
          )}
        </div>
      </section>

      {/* 5. RASTREAMENTO */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
          <Link2 className="h-3.5 w-3.5" />
          Rastreamento de pedidos
        </div>
        <h3 className="mt-2 text-sm font-bold text-slate-900 sm:text-base">
          Como cada pedido entra na conta da campanha
        </h3>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Cupom exclusivo (válido {ceiling.eligible_hours_label})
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

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                Link rastreável para Stories (UTM)
              </span>
              <button
                type="button"
                onClick={() => handleCopy("utm", roi_defaults.sample_utm_link)}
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

        <ol className="mt-3.5 grid gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:grid-cols-3">
          <li>
            <strong>1. Clique:</strong> o link UTM registra o formato e o dia da
            divulgação.
          </li>
          <li>
            <strong>2. Pedido:</strong> o cupom amarra o carrinho no WhatsApp
            dentro do horário permitido.
          </li>
          <li>
            <strong>3. Fechamento:</strong> o painel apura margem de contribuição
            após cupom e recompra em 30 dias.
          </li>
        </ol>
      </section>

      {/* 6. EXEMPLO ILUSTRATIVO DE HISTÓRICO (TOQUE NA BARRA ABRE BOTTOM SHEET) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              <FlaskConical className="h-3 w-3 text-lume-navy" />
              Exemplo ilustrativo • dados simulados ({attr.total_actions} ações)
            </span>
            <h3 className="mt-2 text-sm font-bold text-slate-900">
              Como o histórico aparece após rodar as primeiras ações
            </h3>
            <p className="text-xs text-slate-500">
              {formatReturnPerRealSentence(
                attr.blended_roi_multiple,
                roi_defaults.default_coupon_discount_pct
              )}{" "}
              Toque em uma barra ou ação abaixo para abrir o funil completo.
            </p>
          </div>
        </div>

        {/* KPIS DE AQUISIÇÃO E RECOMPRA */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50 p-2.5 sm:p-3">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <UserPlus className="h-3 w-3 text-lume-navy" />
              Clientes novos
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {attr.total_new_customers}
            </strong>
            <span className="text-[10px] text-slate-500">
              em {attr.total_tracked_orders} pedidos
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 p-2.5 sm:p-3">
            <span className="block text-[11px] text-slate-500">
              Custo / cliente novo
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-slate-900">
              {formatBRL(attr.avg_cost_per_new_customer_brl)}
            </strong>
            <span className="text-[10px] text-slate-500">
              CPC {formatBRL(attr.avg_cpc_brl)}
            </span>
          </div>

          <div className="rounded-xl bg-emerald-50/80 p-2.5 sm:p-3">
            <span className="block text-[11px] text-emerald-800">
              Recompra em 30d
            </span>
            <strong className="mt-0.5 block text-sm font-bold text-emerald-700">
              {formatPct(attr.avg_repeat_30d_rate_pct)}
            </strong>
            <span className="text-[10px] text-emerald-700">
              dos clientes novos
            </span>
          </div>
        </div>

        {/* GRÁFICO CLICÁVEL */}
        <div className="mt-4">
          <SocialRoiChart
            actions={past_actions}
            onSelectAction={setSelectedAction}
          />
        </div>

        {/* PÍLULAS CLICÁVEIS (ACESSO RÁPIDO AO BOTTOM SHEET NO CELULAR) */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {past_actions.map((action) => {
            const pillColor =
              action.roi_multiple >= 3
                ? "border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50"
                : action.roi_multiple >= 1
                  ? "border-blue-200 bg-blue-50/60 hover:bg-blue-50"
                  : "border-rose-200 bg-rose-50/60 hover:bg-rose-50";

            return (
              <button
                key={action.id}
                type="button"
                onClick={() => setSelectedAction(action)}
                className={`rounded-xl border p-2.5 text-left transition ${pillColor}`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500">
                  <span>
                    {action.weekday_label} • {formatDayMonth(action.date)}
                  </span>
                  <strong
                    className={
                      action.roi_multiple >= 3
                        ? "text-emerald-700"
                        : action.roi_multiple >= 1
                          ? "text-lume-navy"
                          : "text-rose-700"
                    }
                  >
                    {formatNum(action.roi_multiple, 1)}×
                  </strong>
                </div>
                <p className="mt-1 truncate text-xs font-bold text-slate-900">
                  {action.title}
                </p>
                <span className="text-[10px] text-slate-500">
                  Ver funil e relatório →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* BOTTOM SHEET DE DETALHES DA AÇÃO */}
      <ActionDetailSheet
        action={selectedAction}
        onClose={() => setSelectedAction(null)}
        onToast={showToast}
      />

      {/* TOAST FLUTUANTE "COPIADO!" */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg md:bottom-6"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}