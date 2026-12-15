from __future__ import annotations

import pandas as pd

from lume_pipeline.domain.schemas import (
    GeomarketingSection,
    MapLensMeta,
    NeighborhoodGeoMetric,
    OpportunityTag,
    StoreGeoPoint,
)
from lume_pipeline.models.config import DomainConfig


def analyze_geomarketing(
    orders_df: pd.DataFrame, config: DomainConfig
) -> GeomarketingSection:
    geo_cfg = config.simulation.anomalies.geo_imbalance
    high_delay_set = set(geo_cfg.high_delay_neighborhoods)
    blue_ocean_set = set(geo_cfg.blue_ocean_neighborhoods)

    delivery_all = orders_df[orders_df["neighborhood_id"].notna()].copy()

    lenses = [
        MapLensMeta(
            id="revenue",
            label="Receita Atual",
            description="Concentração de faturamento e pedidos concluídos por bairro.",
            metric_label="Faturamento 90d (R$)",
        ),
        MapLensMeta(
            id="blue_ocean",
            label="Oceano Azul",
            description=(
                "Bairros próximos de alto potencial de consumo com baixa penetração "
                "atual — ideais para mídia local e parcerias."
            ),
            metric_label="Score Oceano Azul",
        ),
        MapLensMeta(
            id="logistics",
            label="Eficiência Logística",
            description=(
                "Tempo médio de entrega, cancelamento e subsídio de frete por região."
            ),
            metric_label="Entrega Média (min)",
        ),
    ]

    neighborhood_metrics: list[NeighborhoodGeoMetric] = []
    for nb in config.bairros.neighborhoods:
        nb_all = delivery_all[delivery_all["neighborhood_id"] == nb.id]
        nb_ok = nb_all[~nb_all["is_canceled"]]

        ok_orders = len(nb_ok)
        gross_rev = float(nb_ok["gross_revenue"].sum())
        net_profit = float(nb_ok["net_profit"].sum())
        avg_ticket = (gross_rev / ok_orders) if ok_orders > 0 else 0.0
        avg_fee = (
            float(nb_ok["delivery_fee_charged"].mean())
            if ok_orders > 0
            else nb.delivery_fee
        )
        avg_courier = (
            float(nb_ok["courier_cost"].mean()) if ok_orders > 0 else 0.0
        )
        net_deliv_margin = avg_fee - avg_courier
        avg_deliv_min = (
            float(nb_ok["delivery_time_min"].mean())
            if ok_orders > 0
            else nb.avg_delivery_min
        )
        cancel_pct = (
            float(nb_all["is_canceled"].mean() * 100.0) if len(nb_all) > 0 else 0.0
        )
        blue_ocean_score = nb.potential_index * (1.0 - nb.current_penetration)

        if nb.id in high_delay_set or avg_deliv_min >= 40.0 or net_deliv_margin < -2.0:
            tag: OpportunityTag = "logistics_alert"
            action = (
                f"Reajustar taxa de entrega ou exigir pedido mínimo: frete atual "
                f"gera déficit de R$ {abs(net_deliv_margin):.2f}/pedido e entrega de "
                f"{avg_deliv_min:.0f} min."
            )
        elif nb.id in blue_ocean_set or blue_ocean_score >= 60.0:
            tag = "blue_ocean"
            action = (
                f"Priorizar tráfego pago geolocalizado e criadores locais: entrega "
                f"rápida ({avg_deliv_min:.0f} min) e penetração de apenas "
                f"{nb.current_penetration * 100:.0f}%."
            )
        elif nb.current_penetration >= 0.60:
            tag = "core"
            action = (
                "Base consolidada: focar em migração de clientes recorrentes do "
                "iFood para o canal próprio via encarte e clube VIP."
            )
        else:
            tag = "standard"
            action = (
                "Operação equilibrada: manter cobertura atual e testar campanhas "
                "em dias de menor movimento (segunda a quarta)."
            )

        neighborhood_metrics.append(
            NeighborhoodGeoMetric(
                id=nb.id,
                name=nb.name,
                lat=nb.lat,
                lng=nb.lng,
                distance_km=nb.distance_km,
                income_tier=nb.income_tier,
                potential_index=nb.potential_index,
                current_penetration=nb.current_penetration,
                orders=ok_orders,
                gross_revenue=round(gross_rev, 2),
                net_profit=round(net_profit, 2),
                avg_ticket=round(avg_ticket, 2),
                delivery_fee_charged=round(avg_fee, 2),
                avg_courier_cost=round(avg_courier, 2),
                net_delivery_margin_per_order=round(net_deliv_margin, 2),
                avg_delivery_min=round(avg_deliv_min, 1),
                cancel_rate_pct=round(cancel_pct, 1),
                blue_ocean_score=round(blue_ocean_score, 1),
                opportunity_tag=tag,
                recommended_action=action,
            )
        )

    store_cfg = config.bairros.store_location
    return GeomarketingSection(
        store=StoreGeoPoint(
            name=store_cfg.name,
            city=store_cfg.city,
            state=store_cfg.state,
            lat=store_cfg.lat,
            lng=store_cfg.lng,
        ),
        lenses=lenses,
        neighborhoods=neighborhood_metrics,
    )