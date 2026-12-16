export type KpiStatus = "positive" | "warning" | "critical" | "neutral";
export type KpiUnit = "BRL" | "pct" | "count" | "min" | "rating";
export type DeltaUnit = "pct" | "pp" | "pts";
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
export type ChartEventType = "peak" | "holiday" | "commercial";
export type ActionStatus = "winner" | "solid" | "needs_adjustment";

export interface DashboardMetadata {
  schema_version: string;
  generated_at: string;
  brand_name: string;
  is_simulated: boolean;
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
  delta_value: number | null;
  delta_unit: DeltaUnit;
  higher_is_better: boolean;
  unit: KpiUnit;
  status: KpiStatus;
  helper_text: string;
}

export interface ExecutiveInsight {
  id: string;
  pillar: PillarType;
  urgency: SeverityLevel;
  impact_level: SeverityLevel;
  title: string;
  summary: string;
  estimated_monthly_impact_brl: number;
  proven_monthly_impact_brl: number;
  hypothesis_monthly_impact_brl: number;
  scenario_conservative_brl: number;
  scenario_base_brl: number;
  scenario_optimistic_brl: number;
  methodology: string;
  recommended_action: string;
}

export interface DailySeriesPoint {
  date: string;
  gross_revenue: number;
  contribution_margin: number;
  orders: number;
  is_forecast: boolean;
  lower_bound: number | null;
  upper_bound: number | null;
}

export interface ForecastSummary {
  days: number;
  start_date: string;
  end_date: string;
  total_projected_revenue_brl: number;
  total_lower_bound_brl: number;
  total_upper_bound_brl: number;
  previous_period_revenue_brl: number;
  delta_vs_previous_pct: number;
  holiday_note: string;
}

export interface ChartEvent {
  date: string;
  label: string;
  event_type: ChartEventType;
}

export interface CustomerBaseSummary {
  unique_customers: number;
  repeat_customers: number;
  repeat_rate_pct: number;
  avg_orders_per_customer: number;
  new_customers_last_30d: number;
}

export interface PaymentMethodMetric {
  method_id: string;
  label: string;
  short_label: string;
  orders: number;
  order_share_pct: number;
  gross_revenue: number;
  revenue_share_pct: number;
  effective_fee_pct: number;
  total_fees_brl: number;
  settlement_label: string;
}

export interface TopSellingItem {
  item_id: string;
  name: string;
  category: string;
  units_sold: number;
  revenue: number;
  unit_contribution_margin: number;
  quadrant: MenuQuadrant;
}

export interface ExecutiveSection {
  kpis: KpiMetric[];
  monthly_contribution_baseline_brl: number;
  recoverable_monthly_contribution_brl: number;
  recoverable_monthly_conservative_brl: number;
  recoverable_monthly_optimistic_brl: number;
  recoverable_uplift_pct: number;
  recoverable_annual_contribution_brl: number;
  insights: ExecutiveInsight[];
  daily_series: DailySeriesPoint[];
  forecast_summary: ForecastSummary;
  chart_events: ChartEvent[];
  customer_summary: CustomerBaseSummary;
  payment_methods: PaymentMethodMetric[];
  top_items: TopSellingItem[];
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
  contribution_margin: number;
  contribution_margin_pct: number;
  contribution_per_order: number;
  loss_making_orders_count: number;
  loss_making_orders_pct: number;
}

export interface MigrationSimulatorParams {
  monthly_ifood_orders: number;
  ifood_avg_contribution_per_order: number;
  whatsapp_avg_contribution_per_order: number;
  ifood_loss_orders_monthly_leak_brl: number;
  default_migration_pct: number;
}

export interface FinanceSection {
  monthly_gross_revenue_brl: number;
  monthly_contribution_margin_brl: number;
  default_fixed_costs_monthly_brl: number;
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
  total_contribution: number;
  prep_time_min: number;
  contribution_per_prep_min: number;
  quadrant: MenuQuadrant;
  is_prep_bottleneck: boolean;
  operational_tag: string | null;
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
  incremental_monthly_contribution_brl: number;
  suggested_action: string;
}

export interface MenuSection {
  avg_units_threshold: number;
  avg_unit_margin_brl_threshold: number;
  avg_margin_pct_threshold: number;
  cross_sell_total_monthly_revenue_brl: number;
  cross_sell_total_monthly_contribution_brl: number;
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
  total_canceled_revenue_90d_brl: number;
  peak_canceled_revenue_90d_brl: number;
  over_60m_orders: number;
  over_60m_cancel_rate_pct: number;
  over_60m_avg_rating: number;
  over_60m_canceled_revenue_90d_brl: number;
  recoverable_monthly_contribution_brl: number;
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
  contribution_margin: number;
  avg_ticket: number;
  delivery_fee_charged: number;
  avg_courier_cost: number;
  net_delivery_margin_per_order: number;
  avg_delivery_min: number;
  cancel_rate_pct: number;
  raw_blue_ocean_score: number;
  blue_ocean_score: number;
  logistics_penalty_factor: number;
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


// --- ABA 6: PLANO DE CAMPANHA & PARCEIROS ---

export type CampaignOwnerRole = "Influenciador" | "Restaurante" | "Lume";

export interface WeekdayCapacityMetric {
  weekday: number;
  weekday_label: string;
  avg_daily_revenue_brl: number;
  avg_daily_orders: number;
  avg_prep_min: number;
  cancel_rate_pct: number;
  is_idle_capacity: boolean;
}

export interface MonTueBenchmark {
  mon_avg_revenue_brl: number;
  tue_avg_revenue_brl: number;
  wed_avg_revenue_brl: number;
  sat_avg_revenue_brl: number;
  extra_monthly_revenue_brl: number;
  extra_monthly_contribution_brl: number;
}

export interface CapacityCeiling {
  safe_prep_threshold_min: number;
  safe_hourly_orders_limit: number;
  eligible_hours_label: string;
  max_extra_orders_per_hour: number;
  max_extra_orders_per_night: number;
  max_extra_orders_per_week: number;
  coupon_validity_rule: string;
}

export interface PuzzleHeroItem {
  item_id: string;
  name: string;
  category: string;
  unit_contribution_margin: number;
  margin_pct: number;
  units_sold: number;
  suggested_angle: string;
}

export interface CampaignRoleAssignment {
  owner: CampaignOwnerRole;
  responsibility: string;
}

export interface CampaignPlanItem {
  id: string;
  title: string;
  target_days: string;
  valid_window: string;
  format_label: string;
  target_neighborhood: string;
  hero_items: string[];
  coupon_code: string;
  utm_campaign: string;
  target_channel: string;
  target_monthly_orders: number;
  estimated_monthly_contribution_brl: number;
  owners: CampaignRoleAssignment[];
  rationale: string;
}

export interface CalendarSlot {
  weekday_label: string;
  campaign_short_title: string;
  format_short: string;
  coupon_code: string;
  owner: CampaignOwnerRole;
}

export interface CalendarWeek {
  week_number: number;
  theme: string;
  slots: CalendarSlot[];
}

export interface CampaignRoiDefaults {
  default_extra_orders_per_month: number;
  default_campaign_cost_brl: number;
  default_coupon_discount_pct: number;
  default_commission_per_order_brl: number;
  default_organic_share_pct: number;
  default_migrated_share_pct: number;
  whatsapp_avg_ticket_brl: number;
  whatsapp_avg_contribution_per_order_brl: number;
  ifood_avg_contribution_per_order_brl: number;
  whatsapp_incremental_contribution_per_order_brl: number;
  sample_coupon_code: string;
  sample_utm_link: string;
}

export interface SocialActionMetric {
  id: string;
  date: string;
  weekday_label: string;
  title: string;
  format_label: string;
  neighborhood: string;
  promoted_items: string[];
  coupon_code: string;
  coupon_discount_pct: number;
  spend_brl: number;
  impressions: number;
  clicks: number;
  whatsapp_chats: number;
  cpc_brl: number;
  tracked_orders: number;
  cost_per_order_brl: number;
  conversion_rate_pct: number;
  new_customers: number;
  cost_per_new_customer_brl: number;
  repeat_30d_customers: number;
  repeat_30d_rate_pct: number;
  revenue_generated_brl: number;
  gross_contribution_before_coupon_brl: number;
  coupon_discount_total_brl: number;
  contribution_generated_brl: number;
  net_profit_brl: number;
  roi_multiple: number;
  status: ActionStatus;
  takeaway: string;
}

export interface SocialAttributionSummary {
  total_actions: number;
  total_spend_brl: number;
  total_impressions: number;
  total_clicks: number;
  total_whatsapp_chats: number;
  avg_cpc_brl: number;
  total_tracked_orders: number;
  avg_conversion_rate_pct: number;
  total_new_customers: number;
  avg_cost_per_new_customer_brl: number;
  avg_repeat_30d_rate_pct: number;
  total_revenue_brl: number;
  total_coupon_discount_brl: number;
  total_contribution_brl: number;
  total_net_profit_brl: number;
  blended_roi_multiple: number;
}

export interface CampaignSection {
  weekday_capacity: WeekdayCapacityMetric[];
  mon_tue_to_wed_benchmark: MonTueBenchmark;
  capacity_ceiling: CapacityCeiling;
  puzzle_hero_items: PuzzleHeroItem[];
  recommended_campaigns: CampaignPlanItem[];
  calendar_weeks: CalendarWeek[];
  roi_defaults: CampaignRoiDefaults;
  attribution_summary: SocialAttributionSummary;
  past_actions: SocialActionMetric[];
}

// --- ANÁLISES TEMPORAIS E PRIORIZAÇÃO ("ONDE ATACAR PRIMEIRO") ---

export interface TemporalPeriodBucket {
  period_id: string;
  label: string;
  start_date: string;
  end_date: string;
  completed_orders: number;
  canceled_orders: number;
  cancel_rate_pct: number;
  gross_revenue_brl: number;
  contribution_margin_brl: number;
  contribution_margin_pct: number;
  avg_ticket_brl: number;
  avg_prep_min: number;
  avg_rating: number;
}

export interface PeriodComparisonDelta {
  metric_label: string;
  recent_value: number;
  previous_value: number;
  delta_label: string;
  favorable: boolean;
}

export type WeekdayGroupId = "mon_wed" | "thu" | "fri_sun";

export interface WeekdayGroupMetric {
  group_id: WeekdayGroupId;
  label: string;
  avg_daily_revenue_brl: number;
  avg_daily_orders: number;
  avg_prep_min: number;
  cancel_rate_pct: number;
}

export type AttackCategoryType = "Estancar perdas" | "Crescer com margem";

export type PillarId =
  | "executive"
  | "finance"
  | "menu"
  | "operations"
  | "geomarketing"
  | "campaign";

export interface PriorityAttackItem {
  rank: number;
  id: string;
  pillar: PillarId;
  category_type: AttackCategoryType;
  title: string;
  proven_monthly_brl: number;
  hypothesis_monthly_brl: number;
  total_monthly_impact_brl: number;
  headline_fact: string;
  action_steps: string[];
}


export interface TemporalAnalyticsSection {
  monthly_series: TemporalPeriodBucket[];
  recent_30d: TemporalPeriodBucket;
  previous_30d: TemporalPeriodBucket;
  recent_vs_previous: PeriodComparisonDelta[];
  weekday_groups: WeekdayGroupMetric[];
  attack_priorities: PriorityAttackItem[];
}

// --- PAYLOAD RAIZ ---

export interface DashboardPayload {
  metadata: DashboardMetadata;
  executive: ExecutiveSection;
  finance: FinanceSection;
  menu: MenuSection;
  operations: OperationsSection;
  geomarketing: GeomarketingSection;
  campaign: CampaignSection;
  temporal: TemporalAnalyticsSection;
}