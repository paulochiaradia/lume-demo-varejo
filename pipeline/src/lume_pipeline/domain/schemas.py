from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

KpiStatus = Literal["positive", "warning", "critical", "neutral"]
KpiUnit = Literal["BRL", "pct", "count", "min", "rating"]
PillarType = Literal["finance", "menu", "operations", "geomarketing"]
SeverityLevel = Literal["high", "medium", "low"]
MenuQuadrant = Literal["star", "plowhorse", "puzzle", "dog"]
OpportunityTag = Literal["core", "blue_ocean", "logistics_alert", "standard"]
WaterfallStepType = Literal["revenue", "deduction", "subtotal", "profit"]
MapLensId = Literal["revenue", "blue_ocean", "logistics"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- METADATA ---


class DashboardMetadata(StrictModel):
    schema_version: str = Field(default="1.0.0")
    generated_at: datetime
    brand_name: str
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
    delta_pct: float | None = None
    unit: KpiUnit
    status: KpiStatus
    helper_text: str


class ExecutiveInsight(StrictModel):
    id: str
    pillar: PillarType
    severity: SeverityLevel
    title: str
    summary: str
    estimated_monthly_impact_brl: float = Field(ge=0)
    recommended_action: str


class DailySeriesPoint(StrictModel):
    date: date
    gross_revenue: float
    net_profit: float
    orders: int = Field(ge=0)
    is_forecast: bool = False
    lower_bound: float | None = None
    upper_bound: float | None = None


class ExecutiveSection(StrictModel):
    kpis: list[KpiMetric]
    recoverable_monthly_profit_brl: float = Field(ge=0)
    insights: list[ExecutiveInsight]
    daily_series: list[DailySeriesPoint]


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
    net_profit: float
    net_margin_pct: float
    profit_per_order: float
    loss_making_orders_count: int = Field(ge=0)
    loss_making_orders_pct: float


class MigrationSimulatorParams(StrictModel):
    monthly_ifood_orders: float = Field(ge=0)
    ifood_avg_profit_per_order: float
    whatsapp_avg_profit_per_order: float
    ifood_loss_orders_monthly_leak_brl: float = Field(ge=0)
    default_migration_pct: float = Field(default=25.0, ge=0, le=100)


class FinanceSection(StrictModel):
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
    total_profit: float
    prep_time_min: float
    profit_per_prep_min: float
    quadrant: MenuQuadrant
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
    suggested_action: str


class MenuSection(StrictModel):
    avg_units_threshold: float
    avg_margin_pct_threshold: float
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
    peak_lost_revenue_brl: float = Field(ge=0)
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
    net_profit: float
    avg_ticket: float
    delivery_fee_charged: float
    avg_courier_cost: float
    net_delivery_margin_per_order: float
    avg_delivery_min: float
    cancel_rate_pct: float
    blue_ocean_score: float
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


# --- PAYLOAD RAIZ ---


class DashboardPayload(StrictModel):
    metadata: DashboardMetadata
    executive: ExecutiveSection
    finance: FinanceSection
    menu: MenuSection
    operations: OperationsSection
    geomarketing: GeomarketingSection