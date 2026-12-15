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
from lume_pipeline.utils.formatting import fmt_brl, fmt_num, fmt_pct


def analyze_geomarketing(
    orders_df: pd.DataFrame, config: DomainConfig
) -> GeomarketingSection:
    geo_cfg = config.simulation.anomalies.geo_imbalance
    high_delay_set = set(geo_cfg.high_delay_neighborhoods)
    blue_ocean_set = set(geo_cfg.blue_ocean_neighborhoods)

    delivery_all = orders_df[orders_df["neighborhood_id"].notna()].copy()

    centro_ok = delivery_all[
        (delivery_all["neighborhood_id"] == "centro") & (~delivery_all["is_canceled"])
    ]
    centro_deliv_min = (
        float(centro_ok["delivery_time_min"].mean()) if len(centro_ok) > 0 else 18.0
    )

    lenses = [
        MapLensMeta(
            id="revenue",
            label="Receita Atual",
            description="Concentração de faturamento e pedidos concluídos por bairro.",
            metric_label="Faturamento 90d (R$)",
        ),
        MapLensMeta(
            id="blue_ocean",
            label="Oceano Azul Ajustado",
            description=(
                "Potencial não explorado ajustado por saldo de frete e tempo de "
                "entrega — prioriza expansão realmente lucrativa."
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
        contrib_margin = float(nb_ok["net_profit"].sum())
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

        # Score bruto de demanda não capturada
        raw_blue_ocean = nb.potential_index * (1.0 - nb.current_penetration)

        # Penalização por tempo de entrega acima do baseline do Centro (20 min)
        speed_factor = max(0.35, min(1.0, 1.0 - max(0.0, avg_deliv_min - 20.0) * 0.02))

        # Penalização por margem logística baixa ou negativa (frete - custo motoboy)
        if net_deliv_margin >= 1.50:
            freight_factor = 1.05
        elif net_deliv_margin >= 0.0:
            freight_factor = 0.72 + (net_deliv_margin / 1.50) * 0.33
        else:
            freight_factor = max(0.25, 0.72 + net_deliv_margin * 0.12)

        logistics_factor = round(speed_factor * freight_factor, 3)
        adjusted_blue_ocean = min(100.0, raw_blue_ocean * logistics_factor)

        if nb.id in high_delay_set or avg_deliv_min >= 37.0 or net_deliv_margin < -1.5:
            tag: OpportunityTag = "logistics_alert"
            action = (
                f"Reajustar taxa de entrega ou exigir pedido mínimo: frete atual "
                f"gera déficit de {fmt_brl(abs(net_deliv_margin))}/pedido e entrega de "
                f"{fmt_num(avg_deliv_min, 0)} min (vs. {fmt_num(centro_deliv_min, 0)} min no Centro)."
            )
        elif nb.id in blue_ocean_set or adjusted_blue_ocean >= 45.0:
            tag = "blue_ocean"
            if net_deliv_margin <= 0.30:
                action = (
                    f"Alta demanda não capturada ({fmt_pct(nb.current_penetration * 100, 0)} de penetração), "
                    f"mas com entrega de {fmt_num(avg_deliv_min, 0)} min e margem de frete quase nula "
                    f"({fmt_brl(net_deliv_margin)}/pedido): expandir apenas via WhatsApp próprio com "
                    f"pedido mínimo ou taxa reajustada em +R$ 2,00."
                )
            elif net_deliv_margin < 1.20:
                action = (
                    f"Bom potencial ({fmt_pct(nb.current_penetration * 100, 0)} de penetração), "
                    f"entrega intermediária ({fmt_num(avg_deliv_min, 0)} min vs. {fmt_num(centro_deliv_min, 0)} min no Centro) "
                    f"e saldo de frete apertado ({fmt_brl(net_deliv_margin)}/pedido): "
                    f"priorizar combos no canal próprio (seg–qua) para diluir a entrega."
                )
            else:
                action = (
                    f"Melhor equilíbrio entre demanda reprimida ({fmt_pct(nb.current_penetration * 100, 0)} de penetração) "
                    f"e saldo positivo de frete (+{fmt_brl(net_deliv_margin)}/pedido em {fmt_num(avg_deliv_min, 0)} min): "
                    f"alvo prioritário para campanhas geolocalizadas e influenciador em seg–qua."
                )
        elif nb.current_penetration >= 0.60:
            tag = "core"
            action = (
                f"Base consolidada com entrega rápida ({fmt_num(avg_deliv_min, 0)} min): "
                f"focar em migração de clientes recorrentes do iFood para o WhatsApp próprio."
            )
        else:
            tag = "standard"
            action = (
                f"Operação equilibrada ({fmt_num(avg_deliv_min, 0)} min, saldo de frete "
                f"{fmt_brl(net_deliv_margin)}/pedido): testar campanhas de recompra de segunda a quarta."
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
                contribution_margin=round(contrib_margin, 2),
                avg_ticket=round(avg_ticket, 2),
                delivery_fee_charged=round(avg_fee, 2),
                avg_courier_cost=round(avg_courier, 2),
                net_delivery_margin_per_order=round(net_deliv_margin, 2),
                avg_delivery_min=round(avg_deliv_min, 1),
                cancel_rate_pct=round(cancel_pct, 1),
                raw_blue_ocean_score=round(raw_blue_ocean, 1),
                blue_ocean_score=round(adjusted_blue_ocean, 1),
                logistics_penalty_factor=logistics_factor,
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