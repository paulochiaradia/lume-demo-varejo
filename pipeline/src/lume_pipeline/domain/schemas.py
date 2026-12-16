from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

KpiStatus = Literal["positive", "warning", "critical", "neutral"]
KpiUnit = Literal["BRL", "pct", "count", "min", "rating"]
DeltaUnit = Literal["pct", "pp", "pts"]
PillarType = Literal["finance", "menu", "operations", "geomarketing"]
SeverityLevel = Literal["high", "medium", "low"]
MenuQuadrant = Literal["star", "plowhorse", "puzzle", "dog"]
OpportunityTag = Literal["core", "blue_ocean", "logistics_alert", "standard"]
WaterfallStepType = Literal["revenue", "deduction", "subtotal", "profit"]
MapLensId = Literal["revenue", "blue_ocean", "logistics"]
ChartEventType = Literal["peak", "holiday", "commercial"]
ActionStatus = Literal["winner", "solid", "needs_adjustment"]

class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- METADATA ---


class DashboardMetadata(StrictModel):
    schema_version: str = Field(default="2.0.0")
    generated_at: datetime
    brand_name: str
    is_simulated: bool = Field(default=True)
    city: str
    state: str
    period_start: date
    period_end: date
    days: int = Field(gt=0)
    total_orders: int = Field(ge=0)
    currency: str = Field(default="BRL")


# --- ABA 1: VISÃO EXECUTIVA ---


class KpiMetric(StrictModel):
    id: str
    label: str
    value: float
    delta_value: float | None = None
    delta_unit: DeltaUnit = Field(default="pct")
    higher_is_better: bool = Field(default=True)
    unit: KpiUnit
    status: KpiStatus
    helper_text: str


class ExecutiveInsight(StrictModel):
    id: str
    pillar: PillarType
    urgency: SeverityLevel
    impact_level: SeverityLevel
    title: str
    summary: str
    estimated_monthly_impact_brl: float = Field(ge=0)
    proven_monthly_impact_brl: float = Field(default=0.0, ge=0)
    hypothesis_monthly_impact_brl: float = Field(default=0.0, ge=0)
    scenario_conservative_brl: float = Field(ge=0)
    scenario_base_brl: float = Field(ge=0)
    scenario_optimistic_brl: float = Field(ge=0)
    methodology: str
    recommended_action: str


class DailySeriesPoint(StrictModel):
    date: date
    gross_revenue: float
    contribution_margin: float
    orders: int = Field(ge=0)
    is_forecast: bool = False
    lower_bound: float | None = None
    upper_bound: float | None = None


class ForecastSummary(StrictModel):
    days: int = Field(gt=0)
    start_date: date
    end_date: date
    total_projected_revenue_brl: float = Field(ge=0)
    total_lower_bound_brl: float = Field(ge=0)
    total_upper_bound_brl: float = Field(ge=0)
    previous_period_revenue_brl: float = Field(ge=0)
    delta_vs_previous_pct: float
    holiday_note: str


class ChartEvent(StrictModel):
    date: date
    label: str
    event_type: ChartEventType

class CustomerBaseSummary(StrictModel):
    unique_customers: int = Field(ge=0)
    repeat_customers: int = Field(ge=0)
    repeat_rate_pct: float = Field(ge=0, le=100)
    avg_orders_per_customer: float = Field(ge=0)
    new_customers_last_30d: int = Field(ge=0)


class PaymentMethodMetric(StrictModel):
    method_id: str
    label: str
    short_label: str
    orders: int = Field(ge=0)
    order_share_pct: float = Field(ge=0, le=100)
    gross_revenue: float = Field(ge=0)
    revenue_share_pct: float = Field(ge=0, le=100)
    effective_fee_pct: float = Field(ge=0)
    total_fees_brl: float = Field(ge=0)
    settlement_label: str


class TopSellingItem(StrictModel):
    item_id: str
    name: str
    category: str
    units_sold: int = Field(ge=0)
    revenue: float = Field(ge=0)
    unit_contribution_margin: float
    quadrant: MenuQuadrant

class ExecutiveSection(StrictModel):
    kpis: list[KpiMetric]
    monthly_contribution_baseline_brl: float = Field(ge=0)
    recoverable_monthly_contribution_brl: float = Field(ge=0)
    recoverable_monthly_conservative_brl: float = Field(ge=0)
    recoverable_monthly_optimistic_brl: float = Field(ge=0)
    recoverable_uplift_pct: float = Field(ge=0)
    recoverable_annual_contribution_brl: float = Field(ge=0)
    insights: list[ExecutiveInsight]
    daily_series: list[DailySeriesPoint]
    forecast_summary: ForecastSummary
    chart_events: list[ChartEvent]
    customer_summary: CustomerBaseSummary
    payment_methods: list[PaymentMethodMetric]
    top_items: list[TopSellingItem]


# --- ABA 2: FINANÇAS & CANAIS ---


class WaterfallStep(StrictModel):
    id: str
    label: str
    value: float
    pct_of_gross: float
    step_type: WaterfallStepType


class ChannelPerformance(StrictModel):
    channel_id: str
    label: str
    orders: int = Field(ge=0)
    order_share_pct: float
    gross_revenue: float
    revenue_share_pct: float
    avg_ticket: float
    cmv_total: float
    commission_total: float
    payment_fees_total: float
    coupon_cost_total: float
    delivery_subsidy_total: float
    packaging_total: float
    contribution_margin: float
    contribution_margin_pct: float
    contribution_per_order: float
    loss_making_orders_count: int = Field(ge=0)
    loss_making_orders_pct: float


class MigrationSimulatorParams(StrictModel):
    monthly_ifood_orders: float = Field(ge=0)
    ifood_avg_contribution_per_order: float
    whatsapp_avg_contribution_per_order: float
    ifood_loss_orders_monthly_leak_brl: float = Field(ge=0)
    default_migration_pct: float = Field(default=25.0, ge=0, le=100)


class FinanceSection(StrictModel):
    monthly_gross_revenue_brl: float = Field(ge=0)
    monthly_contribution_margin_brl: float = Field(ge=0)
    default_fixed_costs_monthly_brl: float = Field(ge=0)
    dre_waterfall: list[WaterfallStep]
    channels: list[ChannelPerformance]
    simulator: MigrationSimulatorParams


# --- ABA 3: ENGENHARIA DE CARDÁPIO & CROSS-SELL ---


class MenuItemMetric(StrictModel):
    item_id: str
    name: str
    category: str
    price_balcao: float
    price_ifood: float
    cmv: float
    unit_contribution_margin: float
    margin_pct: float
    ifood_margin_pct: float
    units_sold: int = Field(ge=0)
    revenue: float
    total_contribution: float
    prep_time_min: float
    contribution_per_prep_min: float
    quadrant: MenuQuadrant
    is_prep_bottleneck: bool = False
    operational_tag: str | None = None
    recommendation: str


class CrossSellRule(StrictModel):
    antecedent_id: str
    antecedent_name: str
    consequent_id: str
    consequent_name: str
    support: float
    confidence: float
    lift: float
    overall_attachment_pct: float
    whatsapp_attachment_pct: float
    incremental_monthly_revenue_brl: float = Field(ge=0)
    incremental_monthly_contribution_brl: float = Field(ge=0)
    suggested_action: str


class MenuSection(StrictModel):
    avg_units_threshold: float
    avg_unit_margin_brl_threshold: float
    avg_margin_pct_threshold: float
    cross_sell_total_monthly_revenue_brl: float = Field(ge=0)
    cross_sell_total_monthly_contribution_brl: float = Field(ge=0)
    items: list[MenuItemMetric]
    cross_sell_rules: list[CrossSellRule]


# --- ABA 4: OPERAÇÃO & GARGALOS ---


class HeatmapCell(StrictModel):
    weekday: int = Field(ge=0, le=6)
    weekday_label: str
    hour: int = Field(ge=0, le=23)
    orders: int = Field(ge=0)
    avg_prep_min: float
    avg_delivery_min: float
    cancel_rate_pct: float
    avg_rating: float
    is_bottleneck: bool


class DelayImpactBucket(StrictModel):
    bucket_label: str
    orders: int = Field(ge=0)
    cancel_rate_pct: float
    avg_rating: float
    lost_revenue_brl: float = Field(ge=0)


class BottleneckItem(StrictModel):
    item_id: str
    name: str
    prep_time_min: float
    peak_orders: int = Field(ge=0)
    share_of_delayed_orders_pct: float


class OperationsSection(StrictModel):
    avg_prep_min: float
    p90_prep_min: float
    peak_avg_prep_min: float
    peak_cancel_rate_pct: float
    offpeak_cancel_rate_pct: float
    avg_rating: float
    total_canceled_revenue_90d_brl: float = Field(ge=0)
    peak_canceled_revenue_90d_brl: float = Field(ge=0)
    over_60m_orders: int = Field(ge=0)
    over_60m_cancel_rate_pct: float = Field(ge=0)
    over_60m_avg_rating: float = Field(ge=0)
    over_60m_canceled_revenue_90d_brl: float = Field(ge=0)
    recoverable_monthly_contribution_brl: float = Field(ge=0)
    heatmap: list[HeatmapCell]
    delay_impact: list[DelayImpactBucket]
    bottleneck_items: list[BottleneckItem]


# --- ABA 5: GEOMARKETING & LOGÍSTICA ---


class StoreGeoPoint(StrictModel):
    name: str
    city: str
    state: str
    lat: float
    lng: float


class NeighborhoodGeoMetric(StrictModel):
    id: str
    name: str
    lat: float
    lng: float
    distance_km: float
    income_tier: str
    potential_index: float
    current_penetration: float
    orders: int = Field(ge=0)
    gross_revenue: float
    contribution_margin: float
    avg_ticket: float
    delivery_fee_charged: float
    avg_courier_cost: float
    net_delivery_margin_per_order: float
    avg_delivery_min: float
    cancel_rate_pct: float
    raw_blue_ocean_score: float
    blue_ocean_score: float
    logistics_penalty_factor: float
    opportunity_tag: OpportunityTag
    recommended_action: str


class MapLensMeta(StrictModel):
    id: MapLensId
    label: str
    description: str
    metric_label: str


class GeomarketingSection(StrictModel):
    store: StoreGeoPoint
    lenses: list[MapLensMeta]
    neighborhoods: list[NeighborhoodGeoMetric]


# --- ABA 6: PLANO DE CAMPANHA COM INFLUENCIADOR ---


# --- ABA 6: PLANO DE CAMPANHA & PARCEIROS ---


class WeekdayCapacityMetric(StrictModel):
    weekday: int = Field(ge=0, le=6)
    weekday_label: str
    avg_daily_revenue_brl: float = Field(ge=0)
    avg_daily_orders: float = Field(ge=0)
    avg_prep_min: float = Field(ge=0)
    cancel_rate_pct: float = Field(ge=0)
    is_idle_capacity: bool


class MonTueBenchmark(StrictModel):
    mon_avg_revenue_brl: float = Field(ge=0)
    tue_avg_revenue_brl: float = Field(ge=0)
    wed_avg_revenue_brl: float = Field(ge=0)
    sat_avg_revenue_brl: float = Field(ge=0)
    extra_monthly_revenue_brl: float = Field(ge=0)
    extra_monthly_contribution_brl: float = Field(ge=0)


class CapacityCeiling(StrictModel):
    safe_prep_threshold_min: float = Field(gt=0)
    safe_hourly_orders_limit: float = Field(ge=0)
    eligible_hours_label: str
    max_extra_orders_per_hour: int = Field(ge=0)
    max_extra_orders_per_night: int = Field(ge=0)
    max_extra_orders_per_week: int = Field(ge=0)
    coupon_validity_rule: str


class PuzzleHeroItem(StrictModel):
    item_id: str
    name: str
    category: str
    unit_contribution_margin: float
    margin_pct: float
    units_sold: int = Field(ge=0)
    suggested_angle: str


class CampaignRoleAssignment(StrictModel):
    owner: Literal["Influenciador", "Restaurante", "Lume"]
    responsibility: str


class CampaignPlanItem(StrictModel):
    id: str
    title: str
    target_days: str
    valid_window: str
    format_label: str
    target_neighborhood: str
    hero_items: list[str]
    coupon_code: str
    utm_campaign: str
    target_channel: str
    target_monthly_orders: int = Field(ge=0)
    estimated_monthly_contribution_brl: float = Field(ge=0)
    owners: list[CampaignRoleAssignment]
    rationale: str


class CalendarSlot(StrictModel):
    weekday_label: str
    campaign_short_title: str
    format_short: str
    coupon_code: str
    owner: Literal["Influenciador", "Restaurante", "Lume"]


class CalendarWeek(StrictModel):
    week_number: int = Field(ge=1, le=4)
    theme: str
    slots: list[CalendarSlot]


class CampaignRoiDefaults(StrictModel):
    default_extra_orders_per_month: int = Field(ge=0)
    default_campaign_cost_brl: float = Field(ge=0)
    default_coupon_discount_pct: float = Field(ge=0, le=50)
    default_commission_per_order_brl: float = Field(ge=0)
    default_organic_share_pct: float = Field(ge=0, le=100)
    default_migrated_share_pct: float = Field(ge=0, le=100)
    whatsapp_avg_ticket_brl: float = Field(ge=0)
    whatsapp_avg_contribution_per_order_brl: float
    ifood_avg_contribution_per_order_brl: float
    whatsapp_incremental_contribution_per_order_brl: float
    sample_coupon_code: str
    sample_utm_link: str


class SocialActionMetric(StrictModel):
    id: str
    date: date
    weekday_label: str
    title: str
    format_label: str
    neighborhood: str
    promoted_items: list[str]
    coupon_code: str
    coupon_discount_pct: float = Field(ge=0)
    spend_brl: float = Field(ge=0)
    impressions: int = Field(ge=0)
    clicks: int = Field(ge=0)
    whatsapp_chats: int = Field(ge=0)
    cpc_brl: float = Field(ge=0)
    tracked_orders: int = Field(ge=0)
    cost_per_order_brl: float = Field(ge=0)
    conversion_rate_pct: float = Field(ge=0)
    new_customers: int = Field(ge=0)
    cost_per_new_customer_brl: float = Field(ge=0)
    repeat_30d_customers: int = Field(ge=0)
    repeat_30d_rate_pct: float = Field(ge=0)
    revenue_generated_brl: float = Field(ge=0)
    gross_contribution_before_coupon_brl: float = Field(ge=0)
    coupon_discount_total_brl: float = Field(ge=0)
    contribution_generated_brl: float
    net_profit_brl: float
    roi_multiple: float
    status: ActionStatus
    takeaway: str


class SocialAttributionSummary(StrictModel):
    total_actions: int = Field(ge=0)
    total_spend_brl: float = Field(ge=0)
    total_impressions: int = Field(ge=0)
    total_clicks: int = Field(ge=0)
    total_whatsapp_chats: int = Field(ge=0)
    avg_cpc_brl: float = Field(ge=0)
    total_tracked_orders: int = Field(ge=0)
    avg_conversion_rate_pct: float = Field(ge=0)
    total_new_customers: int = Field(ge=0)
    avg_cost_per_new_customer_brl: float = Field(ge=0)
    avg_repeat_30d_rate_pct: float = Field(ge=0)
    total_revenue_brl: float = Field(ge=0)
    total_coupon_discount_brl: float = Field(ge=0)
    total_contribution_brl: float
    total_net_profit_brl: float
    blended_roi_multiple: float


class CampaignSection(StrictModel):
    weekday_capacity: list[WeekdayCapacityMetric]
    mon_tue_to_wed_benchmark: MonTueBenchmark
    capacity_ceiling: CapacityCeiling
    puzzle_hero_items: list[PuzzleHeroItem]
    recommended_campaigns: list[CampaignPlanItem]
    calendar_weeks: list[CalendarWeek]
    roi_defaults: CampaignRoiDefaults
    attribution_summary: SocialAttributionSummary
    past_actions: list[SocialActionMetric]

    # --- ANÁLISES TEMPORAIS E PRIORIZAÇÃO ("ONDE ATACAR PRIMEIRO") ---


class TemporalPeriodBucket(StrictModel):
    period_id: str
    label: str
    start_date: date
    end_date: date
    completed_orders: int = Field(ge=0)
    canceled_orders: int = Field(ge=0)
    cancel_rate_pct: float = Field(ge=0)
    gross_revenue_brl: float = Field(ge=0)
    contribution_margin_brl: float
    contribution_margin_pct: float
    avg_ticket_brl: float = Field(ge=0)
    avg_prep_min: float = Field(ge=0)
    avg_rating: float = Field(ge=0)


class PeriodComparisonDelta(StrictModel):
    metric_label: str
    recent_value: float
    previous_value: float
    delta_label: str
    favorable: bool


class WeekdayGroupMetric(StrictModel):
    group_id: Literal["mon_wed", "thu", "fri_sun"]
    label: str
    avg_daily_revenue_brl: float = Field(ge=0)
    avg_daily_orders: float = Field(ge=0)
    avg_prep_min: float = Field(ge=0)
    cancel_rate_pct: float = Field(ge=0)
    
PillarId = Literal[
    "executive",
    "finance",
    "menu",
    "operations",
    "geomarketing",
    "campaign",
]


class PriorityAttackItem(StrictModel):
    rank: int = Field(ge=1)
    id: str
    pillar: PillarId
    category_type: Literal["Estancar perdas", "Crescer com margem"]
    title: str
    proven_monthly_brl: float = Field(ge=0)
    hypothesis_monthly_brl: float = Field(ge=0)
    total_monthly_impact_brl: float = Field(ge=0)
    headline_fact: str
    action_steps: list[str]

class TemporalAnalyticsSection(StrictModel):
    monthly_series: list[TemporalPeriodBucket]
    recent_30d: TemporalPeriodBucket
    previous_30d: TemporalPeriodBucket
    recent_vs_previous: list[PeriodComparisonDelta]
    weekday_groups: list[WeekdayGroupMetric]
    attack_priorities: list[PriorityAttackItem]


# --- PAYLOAD RAIZ ---


class DashboardPayload(StrictModel):
    metadata: DashboardMetadata
    executive: ExecutiveSection
    finance: FinanceSection
    menu: MenuSection
    operations: OperationsSection
    geomarketing: GeomarketingSection
    campaign: CampaignSection
    temporal: TemporalAnalyticsSection