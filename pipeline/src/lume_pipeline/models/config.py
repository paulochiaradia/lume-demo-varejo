from __future__ import annotations

from datetime import date
from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict, Field


class StrictConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- CARDÁPIO ---


class MenuMetadata(StrictConfig):
    brand_name: str
    currency: str = "BRL"
    packaging_cost_default: float = Field(ge=0)


class MenuItemConfig(StrictConfig):
    id: str
    name: str
    category: str
    price_balcao: float = Field(gt=0)
    price_ifood: float = Field(gt=0)
    cmv: float = Field(ge=0)
    prep_time_min: int = Field(gt=0)
    base_weight: float = Field(gt=0)
    cross_sell_group: str


class CardapioConfig(StrictConfig):
    metadata: MenuMetadata
    items: list[MenuItemConfig]


# --- BAIRROS ---


class StoreLocationConfig(StrictConfig):
    name: str
    city: str
    state: str
    lat: float
    lng: float


class NeighborhoodConfig(StrictConfig):
    id: str
    name: str
    lat: float
    lng: float
    distance_km: float = Field(ge=0)
    delivery_fee: float = Field(ge=0)
    avg_delivery_min: float = Field(gt=0)
    income_tier: str
    potential_index: float = Field(ge=0, le=100)
    current_penetration: float = Field(gt=0, le=1)
    cancel_rate_base: float = Field(ge=0, le=1)


class BairrosConfig(StrictConfig):
    store_location: StoreLocationConfig
    neighborhoods: list[NeighborhoodConfig]


# --- SIMULAÇÃO & ANOMALIAS ---


class SimulationParams(StrictConfig):
    seed: int
    start_date: date
    days: int = Field(gt=0)
    base_daily_orders: int = Field(gt=0)
    growth_trend_daily: float


class ChannelConfig(StrictConfig):
    label: str
    share: float = Field(gt=0, le=1)
    commission_rate: float = Field(ge=0, le=1)
    payment_fee_rate: float = Field(ge=0, le=1)
    subsidized_coupon_prob: float = Field(ge=0, le=1)
    subsidized_coupon_value: float = Field(ge=0)
    courier_cost_per_km: float = Field(ge=0)


class SeasonalityConfig(StrictConfig):
    weekday_multipliers: dict[int, float]
    hourly_weights: dict[int, float]


class IfoodMarginLeakConfig(StrictConfig):
    enabled: bool
    target_channel: str
    target_items: list[str]
    extra_promo_discount_pct: float = Field(ge=0, le=1)
    free_delivery_promo_prob: float = Field(ge=0, le=1)


class PeakKitchenBottleneckConfig(StrictConfig):
    enabled: bool
    weekdays: list[int]
    hours: list[int]
    bottleneck_items: list[str]
    extra_prep_delay_min: float = Field(ge=0)
    cancel_rate_multiplier: float = Field(ge=1)
    rating_penalty: float = Field(ge=0)


class CrossSellPairConfig(StrictConfig):
    antecedent: str
    consequent: str
    lift_boost_prob: float = Field(ge=0, le=1)


class CrossSellGapConfig(StrictConfig):
    enabled: bool
    underexploited_channel: str
    pairs: list[CrossSellPairConfig]
    whatsapp_attachment_penalty: float = Field(ge=0, le=1)


class GeoImbalanceConfig(StrictConfig):
    enabled: bool
    high_delay_neighborhoods: list[str]
    peak_delivery_delay_extra_min: float = Field(ge=0)
    blue_ocean_neighborhoods: list[str]


class AnomaliesConfig(StrictConfig):
    ifood_margin_leak: IfoodMarginLeakConfig
    peak_kitchen_bottleneck: PeakKitchenBottleneckConfig
    cross_sell_gap: CrossSellGapConfig
    geo_imbalance: GeoImbalanceConfig


class SimulationConfig(StrictConfig):
    simulation: SimulationParams
    channels: dict[str, ChannelConfig]
    seasonality: SeasonalityConfig
    anomalies: AnomaliesConfig


class DomainConfig(StrictConfig):
    cardapio: CardapioConfig
    bairros: BairrosConfig
    simulation: SimulationConfig

    def items_by_id(self) -> dict[str, MenuItemConfig]:
        return {item.id: item for item in self.cardapio.items}

    def neighborhoods_by_id(self) -> dict[str, NeighborhoodConfig]:
        return {nb.id: nb for nb in self.bairros.neighborhoods}


def resolve_default_config_dir() -> Path:
    # pipeline/src/lume_pipeline/models/config.py -> pipeline/config
    return Path(__file__).resolve().parents[3] / "config"


def load_domain_config(config_dir: Path | None = None) -> DomainConfig:
    base_dir = config_dir or resolve_default_config_dir()

    cardapio_raw = yaml.safe_load((base_dir / "cardapio.yaml").read_text(encoding="utf-8"))
    bairros_raw = yaml.safe_load((base_dir / "bairros.yaml").read_text(encoding="utf-8"))
    simulation_raw = yaml.safe_load((base_dir / "simulation.yaml").read_text(encoding="utf-8"))

    return DomainConfig(
        cardapio=CardapioConfig.model_validate(cardapio_raw),
        bairros=BairrosConfig.model_validate(bairros_raw),
        simulation=SimulationConfig.model_validate(simulation_raw),
    )