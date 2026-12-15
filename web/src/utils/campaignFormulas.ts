import type {
  CampaignRoiDefaults,
  SocialActionMetric,
} from "../types/dashboard";
import { formatBRL, formatDayMonth, formatPct } from "./format";

export interface CampaignSimulationInput {
  trackedOrders: number;
  fixedCostBrl: number;
  commissionPerOrderBrl: number;
  couponDiscountPct: number;
  organicSharePct: number;
  migratedSharePct: number;
}

export interface CampaignSimulationResult {
  newOrders: number;
  migratedOrders: number;
  organicOrders: number;
  newSharePct: number;
  effectiveMigratedSharePct: number;
  grossContributionBeforeCouponBrl: number;
  couponDiscountTotalBrl: number;
  contributionAfterCouponBrl: number;
  commissionTotalBrl: number;
  totalInvestmentBrl: number;
  restaurantNetContributionBrl: number;
  influencerEarningsBrl: number;
  returnPerRealInvested: number;
  unitNetBeforeFixedBrl: number;
  breakEvenOrders: number | null;
  hasNegativeAlert: boolean;
  alertReason: string | null;
}

export function calculateCampaignSimulation(
  input: CampaignSimulationInput,
  defaults: CampaignRoiDefaults
): CampaignSimulationResult {
  const organicPct = Math.max(0, Math.min(100, input.organicSharePct));
  const effectiveMigratedPct = Math.max(
    0,
    Math.min(input.migratedSharePct, 100 - organicPct)
  );
  const newPct = Math.max(0, 100 - organicPct - effectiveMigratedPct);

  const organicOrders = Math.round(input.trackedOrders * (organicPct / 100));
  const migratedOrders = Math.round(
    input.trackedOrders * (effectiveMigratedPct / 100)
  );
  const newOrders = Math.max(
    0,
    input.trackedOrders - organicOrders - migratedOrders
  );

  const unitCouponDiscount =
    defaults.whatsapp_avg_ticket_brl * (input.couponDiscountPct / 100);

  const grossBeforeCoupon =
    newOrders * defaults.whatsapp_avg_contribution_per_order_brl +
    migratedOrders * defaults.whatsapp_incremental_contribution_per_order_brl;

  const couponDiscountTotal = input.trackedOrders * unitCouponDiscount;
  const contributionAfterCoupon = grossBeforeCoupon - couponDiscountTotal;

  const commissionTotal = input.trackedOrders * input.commissionPerOrderBrl;
  const totalInvestment = input.fixedCostBrl + commissionTotal;

  const restaurantNet = contributionAfterCoupon - totalInvestment;
  const influencerEarnings = input.fixedCostBrl + commissionTotal;

  const returnPerReal =
    totalInvestment > 0 ? contributionAfterCoupon / totalInvestment : 0;

  const blendedUnitGross =
    (newPct / 100) * defaults.whatsapp_avg_contribution_per_order_brl +
    (effectiveMigratedPct / 100) *
      defaults.whatsapp_incremental_contribution_per_order_brl;

  const unitNetBeforeFixed =
    blendedUnitGross - unitCouponDiscount - input.commissionPerOrderBrl;

  const breakEvenOrders =
    unitNetBeforeFixed > 0
      ? Math.ceil(input.fixedCostBrl / unitNetBeforeFixed)
      : null;

  let alertReason: string | null = null;
  if (unitNetBeforeFixed <= 0) {
    alertReason =
      "A soma de desconto do cupom, comissão por pedido e pedidos que já viriam sem a ação supera a margem incremental por pedido. Reduza o desconto, a comissão ou a parcela orgânica.";
  } else if (restaurantNet < 0) {
    alertReason = `Neste cenário o restaurante fica negativo em ${formatBRL(Math.abs(restaurantNet))}. São necessários pelo menos ${breakEvenOrders} pedidos para empatar o investimento.`;
  }

  return {
    newOrders,
    migratedOrders,
    organicOrders,
    newSharePct: newPct,
    effectiveMigratedSharePct: effectiveMigratedPct,
    grossContributionBeforeCouponBrl: grossBeforeCoupon,
    couponDiscountTotalBrl: couponDiscountTotal,
    contributionAfterCouponBrl: contributionAfterCoupon,
    commissionTotalBrl: commissionTotal,
    totalInvestmentBrl: totalInvestment,
    restaurantNetContributionBrl: restaurantNet,
    influencerEarningsBrl: influencerEarnings,
    returnPerRealInvested: returnPerReal,
    unitNetBeforeFixedBrl: unitNetBeforeFixed,
    breakEvenOrders,
    hasNegativeAlert: alertReason !== null,
    alertReason,
  };
}

export function formatReturnPerRealSentence(
  returnPerReal: number,
  couponDiscountPct: number
): string {
  const discLabel = `cupom de ${formatPct(couponDiscountPct, 0)}`;
  if (returnPerReal < 0) {
    return `Margem após ${discLabel} negativa (${formatBRL(returnPerReal)} para cada R$ 1 investido).`;
  }
  return `Para cada R$ 1 investido voltam ${formatBRL(returnPerReal)} de margem, após ${discLabel}.`;
}

export function buildActionShareReport(action: SocialActionMetric): string {
  const clickRate =
    action.impressions > 0 ? (action.clicks / action.impressions) * 100 : 0;
  const chatRate =
    action.clicks > 0 ? (action.whatsapp_chats / action.clicks) * 100 : 0;
  const closeRate =
    action.whatsapp_chats > 0
      ? (action.tracked_orders / action.whatsapp_chats) * 100
      : 0;

  return [
    `RELATÓRIO DE AÇÃO (EXEMPLO SIMULADO) — ${action.title}`,
    `Data: ${action.weekday_label}, ${formatDayMonth(action.date)} | Bairro: ${action.neighborhood}`,
    `Formato: ${action.format_label} | Cupom: ${action.coupon_code} (${formatPct(action.coupon_discount_pct, 0)})`,
    "",
    "FUNIL DA AÇÃO:",
    `• Alcance (Influenciador): ${action.impressions.toLocaleString("pt-BR")}`,
    `• Cliques (Influenciador): ${action.clicks.toLocaleString("pt-BR")} (${formatPct(clickRate)} | CPC ${formatBRL(action.cpc_brl)})`,
    `• Conversas no WhatsApp (Restaurante): ${action.whatsapp_chats.toLocaleString("pt-BR")} (${formatPct(chatRate)} dos cliques)`,
    `• Pedidos fechados (Restaurante): ${action.tracked_orders} (${formatPct(closeRate)} das conversas)`,
    "",
    "RESULTADO FINANCEIRO (APÓS CUPOM):",
    `• Investido: ${formatBRL(action.spend_brl)}`,
    `• Margem de contribuição após cupom: ${formatBRL(action.contribution_generated_brl)} (desconto: -${formatBRL(action.coupon_discount_total_brl)})`,
    `• Margem líquida: ${action.net_profit_brl >= 0 ? "+" : ""}${formatBRL(action.net_profit_brl)}`,
    `• Retorno: ${formatReturnPerRealSentence(action.roi_multiple, action.coupon_discount_pct)}`,
    "",
    "CLIENTES E RECOMPRA:",
    `• Clientes novos: ${action.new_customers} (custo: ${formatBRL(action.cost_per_new_customer_brl)}/cliente)`,
    `• Recompra em 30 dias: ${formatPct(action.repeat_30d_rate_pct)} (${action.repeat_30d_customers} clientes)`,
    "",
    `RECOMENDAÇÃO / INDÍCIO: ${action.takeaway}`,
  ].join("\n");
}