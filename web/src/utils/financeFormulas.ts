import type { FinanceSection, WaterfallStep } from "../types/dashboard";
import { formatBRL } from "./format";

export interface FixedCostSimulationResult {
  monthlyGrossRevenueBrl: number;
  monthlyContributionMarginBrl: number;
  contributionMarginPct: number;
  fixedCostsMonthlyBrl: number;
  estimatedNetProfitMonthlyBrl: number;
  netMarginPct: number;
  breakEvenMonthlyRevenueBrl: number | null;
  breakEvenDailyRevenueBrl: number | null;
  safetyMarginPct: number;
  revenueShortfallMonthlyBrl: number;
  isLoss: boolean;
}

export interface MigrationSimulationInput {
  migrationPct: number;
  includeLossLeakFix: boolean;
  whatsappIncentiveDiscountPct: number;
}

export interface MigrationSimulationResult {
  migratedOrdersMonthly: number;
  baseGainPerOrderBrl: number;
  incentiveCostPerOrderBrl: number;
  netGainPerOrderBrl: number;
  provenMonthlyGainBrl: number;
  hypothesisMonthlyGainBrl: number;
  totalMonthlyGainBrl: number;
  totalAnnualGainBrl: number;
  hasNegativeAlert: boolean;
  alertReason: string | null;
}

export interface Per100Slice {
  id: string;
  label: string;
  shortLabel: string;
  reaisPer100: number;
  isMargin: boolean;
}

const SHORT_WATERFALL_LABELS: Record<string, string> = {
  gross_revenue: "Faturamento",
  discounts_coupons: "Cupons",
  channel_fees: "Taxas e Comissões",
  net_revenue: "Rec. Líquida",
  cmv: "Insumos (CMV)",
  logistics_packaging: "Entrega e Emb.",
  contribution_margin: "Margem (sobra)",
};

export function getShortWaterfallLabel(step: WaterfallStep): string {
  return SHORT_WATERFALL_LABELS[step.id] ?? step.label;
}

export function calculateFixedCostSimulation(
  finance: FinanceSection,
  fixedCostsMonthlyBrl: number
): FixedCostSimulationResult {
  const gross = finance.monthly_gross_revenue_brl;
  const contrib = finance.monthly_contribution_margin_brl;
  const contribRatio = gross > 0 ? contrib / gross : 0;

  const estimatedNetProfit = contrib - fixedCostsMonthlyBrl;
  const netMarginPct = gross > 0 ? (estimatedNetProfit / gross) * 100 : 0;

  const breakEvenMonthly =
    contribRatio > 0 ? fixedCostsMonthlyBrl / contribRatio : null;
  const breakEvenDaily =
    breakEvenMonthly !== null ? breakEvenMonthly / 30 : null;

  const safetyMarginPct =
    gross > 0 && breakEvenMonthly !== null
      ? ((gross - breakEvenMonthly) / gross) * 100
      : 0;

  const shortfall =
    breakEvenMonthly !== null ? Math.max(0, breakEvenMonthly - gross) : 0;

  return {
    monthlyGrossRevenueBrl: gross,
    monthlyContributionMarginBrl: contrib,
    contributionMarginPct: contribRatio * 100,
    fixedCostsMonthlyBrl,
    estimatedNetProfitMonthlyBrl: estimatedNetProfit,
    netMarginPct,
    breakEvenMonthlyRevenueBrl: breakEvenMonthly,
    breakEvenDailyRevenueBrl: breakEvenDaily,
    safetyMarginPct,
    revenueShortfallMonthlyBrl: shortfall,
    isLoss: estimatedNetProfit < 0,
  };
}

export function calculateMigrationSimulation(
  finance: FinanceSection,
  input: MigrationSimulationInput
): MigrationSimulationResult {
  const sim = finance.simulator;
  const wppChannel = finance.channels.find(
    (c) => c.channel_id === "whatsapp_proprio"
  );
  const wppTicket =
    wppChannel?.avg_ticket ?? finance.channels[0]?.avg_ticket ?? 0;

  const migratedOrdersMonthly = Math.round(
    sim.monthly_ifood_orders * (input.migrationPct / 100)
  );

  const baseGainPerOrder =
    sim.whatsapp_avg_contribution_per_order -
    sim.ifood_avg_contribution_per_order;

  const incentiveCostPerOrder =
    wppTicket * (input.whatsappIncentiveDiscountPct / 100);

  const netGainPerOrder = baseGainPerOrder - incentiveCostPerOrder;
  const hypothesisMonthlyGain = migratedOrdersMonthly * netGainPerOrder;
  const provenMonthlyGain = input.includeLossLeakFix
    ? sim.ifood_loss_orders_monthly_leak_brl
    : 0;

  const totalMonthlyGain = provenMonthlyGain + hypothesisMonthlyGain;
  const totalAnnualGain = totalMonthlyGain * 12;

  let alertReason: string | null = null;
  if (input.migrationPct > 0 && netGainPerOrder < 0) {
    alertReason = `Um desconto de ${input.whatsappIncentiveDiscountPct}% no WhatsApp (${formatBRL(incentiveCostPerOrder)}/pedido) supera a vantagem do canal (${formatBRL(baseGainPerOrder)}/pedido) e reduz a margem em ${formatBRL(Math.abs(netGainPerOrder))} por pedido migrado.`;
  } else if (totalMonthlyGain < 0) {
    alertReason = `Neste cenário a migração gera queda líquida de ${formatBRL(Math.abs(totalMonthlyGain))}/mês na margem de contribuição.`;
  }

  return {
    migratedOrdersMonthly,
    baseGainPerOrderBrl: baseGainPerOrder,
    incentiveCostPerOrderBrl: incentiveCostPerOrder,
    netGainPerOrderBrl: netGainPerOrder,
    provenMonthlyGainBrl: provenMonthlyGain,
    hypothesisMonthlyGainBrl: hypothesisMonthlyGain,
    totalMonthlyGainBrl: totalMonthlyGain,
    totalAnnualGainBrl: totalAnnualGain,
    hasNegativeAlert: alertReason !== null,
    alertReason,
  };
}

export function buildEvery100ReaisBreakdown(
  steps: WaterfallStep[]
): Per100Slice[] {
  if (steps.length === 0) return [];

  const finalStep = steps[steps.length - 1];
  const deductions = steps.filter((s) => s.value < 0);

  const slices: Per100Slice[] = [
    ...deductions.map((s) => ({
      id: s.id,
      label: s.label,
      shortLabel: getShortWaterfallLabel(s),
      reaisPer100: Math.abs(s.pct_of_gross),
      isMargin: false,
    })),
    {
      id: finalStep.id,
      label: finalStep.label,
      shortLabel: "Sobra antes de fixos",
      reaisPer100: Math.max(0, finalStep.pct_of_gross),
      isMargin: true,
    },
  ];

  return slices.sort((a, b) => {
    if (a.isMargin) return 1;
    if (b.isMargin) return -1;
    return b.reaisPer100 - a.reaisPer100;
  });
}