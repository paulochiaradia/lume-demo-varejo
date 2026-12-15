export type KpiStatus = "positive" | "warning" | "critical" | "neutral";
export type KpiUnit = "BRL" | "pct" | "count" | "min" | "rating";
export type PillarType = "finance" | "menu" | "operations" | "geomarketing";
export type SeverityLevel = "high" | "medium" | "low";
export type MenuQuadrant = "star" | "plowhorse" | "puzzle" | "dog";
export type OpportunityTag =
  | "core"
  | "blue_ocean"
  | "logistics_alert"
  | "standard";
export type WaterfallStepType = "revenue" | "deduction" | "subtotal" | "profit";
export type MapLensId = "revenue" | "blue_ocean" | "logistics";

export interface DashboardMetadata {
  schema_version: string;
  generated_at: string;
  brand_name: string;
  city: string;
  state: string;
  period_start: string;
  period_end: string;
  days: number;
  total_orders: number;
  currency: string;
}

// --- ABA 1: VISÃO EXECUTIVA ---

export interface KpiMetric {
  id: string;
  label: string;
  value: number;
  delta_pct: number | null;
  unit: KpiUnit;
  status: KpiStatus;
  helper_text: string;
}

export interface ExecutiveInsight {
  id: string;
  pillar: PillarType;
  severity: SeverityLevel;
  title: string;
  summary: string;
  estimated_monthly_impact_brl: number;
  recommended_action: string;
}

export interface DailySeriesPoint {
  date: string;
  gross_revenue: number;
  net_profit: number;
  orders: number;
  is_forecast: boolean;
  lower_bound: number | null;
  upper_bound: number | null;
}

export interface ExecutiveSection {
  kpis: KpiMetric[];
  recoverable_monthly_profit_brl: number;
  insights: ExecutiveInsight[];
  daily_series: DailySeriesPoint[];
}

// --- ABA 2: FINANÇAS & CANAIS ---

export interface WaterfallStep {
  id: string;
  label: string;
  value: number;
  pct_of_gross: number;
  step_type: WaterfallStepType;
}

export interface ChannelPerformance {
  channel_id: string;
  label: string;
  orders: number;
  order_share_pct: number;
  gross_revenue: number;
  revenue_share_pct: number;
  avg_ticket: number;
  cmv_total: number;
  commission_total: number;
  payment_fees_total: number;
  coupon_cost_total: number;
  delivery_subsidy_total: number;
  packaging_total: number;
  net_profit: number;
  net_margin_pct: number;
  profit_per_order: number;
  loss_making_orders_count: number;
  loss_making_orders_pct: number;
}

export interface MigrationSimulatorParams {
  monthly_ifood_orders: number;
  ifood_avg_profit_per_order: number;
  whatsapp_avg_profit_per_order: number;
  ifood_loss_orders_monthly_leak_brl: number;
  default_migration_pct: number;
}

export interface FinanceSection {
  dre_waterfall: WaterfallStep[];
  channels: ChannelPerformance[];
  simulator: MigrationSimulatorParams;
}

// --- ABA 3: ENGENHARIA DE CARDÁPIO & CROSS-SELL ---

export interface MenuItemMetric {
  item_id: string;
  name: string;
  category: string;
  price_balcao: number;
  price_ifood: number;
  cmv: number;
  unit_contribution_margin: number;
  margin_pct: number;
  ifood_margin_pct: number;
  units_sold: number;
  revenue: number;
  total_profit: number;
  prep_time_min: number;
  profit_per_prep_min: number;
  quadrant: MenuQuadrant;
  recommendation: string;
}

export interface CrossSellRule {
  antecedent_id: string;
  antecedent_name: string;
  consequent_id: string;
  consequent_name: string;
  support: number;
  confidence: number;
  lift: number;
  overall_attachment_pct: number;
  whatsapp_attachment_pct: number;
  incremental_monthly_revenue_brl: number;
  suggested_action: string;
}

export interface MenuSection {
  avg_units_threshold: number;
  avg_margin_pct_threshold: number;
  items: MenuItemMetric[];
  cross_sell_rules: CrossSellRule[];
}

// --- ABA 4: OPERAÇÃO & GARGALOS ---

export interface HeatmapCell {
  weekday: number;
  weekday_label: string;
  hour: number;
  orders: number;
  avg_prep_min: number;
  avg_delivery_min: number;
  cancel_rate_pct: number;
  avg_rating: number;
  is_bottleneck: boolean;
}

export interface DelayImpactBucket {
  bucket_label: string;
  orders: number;
  cancel_rate_pct: number;
  avg_rating: number;
  lost_revenue_brl: number;
}

export interface BottleneckItem {
  item_id: string;
  name: string;
  prep_time_min: number;
  peak_orders: number;
  share_of_delayed_orders_pct: number;
}

export interface OperationsSection {
  avg_prep_min: number;
  p90_prep_min: number;
  peak_avg_prep_min: number;
  peak_cancel_rate_pct: number;
  offpeak_cancel_rate_pct: number;
  avg_rating: number;
  peak_lost_revenue_brl: number;
  heatmap: HeatmapCell[];
  delay_impact: DelayImpactBucket[];
  bottleneck_items: BottleneckItem[];
}

// --- ABA 5: GEOMARKETING & LOGÍSTICA ---

export interface StoreGeoPoint {
  name: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
}

export interface NeighborhoodGeoMetric {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distance_km: number;
  income_tier: string;
  potential_index: number;
  current_penetration: number;
  orders: number;
  gross_revenue: number;
  net_profit: number;
  avg_ticket: number;
  delivery_fee_charged: number;
  avg_courier_cost: number;
  net_delivery_margin_per_order: number;
  avg_delivery_min: number;
  cancel_rate_pct: number;
  blue_ocean_score: number;
  opportunity_tag: OpportunityTag;
  recommended_action: string;
}

export interface MapLensMeta {
  id: MapLensId;
  label: string;
  description: string;
  metric_label: string;
}

export interface GeomarketingSection {
  store: StoreGeoPoint;
  lenses: MapLensMeta[];
  neighborhoods: NeighborhoodGeoMetric[];
}

// --- PAYLOAD RAIZ ---

export interface DashboardPayload {
  metadata: DashboardMetadata;
  executive: ExecutiveSection;
  finance: FinanceSection;
  menu: MenuSection;
  operations: OperationsSection;
  geomarketing: GeomarketingSection;
}