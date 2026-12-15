from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

from lume_pipeline.models.config import (
    DomainConfig,
    MenuItemConfig,
    NeighborhoodConfig,
)


def _weighted_choice_idx(rng: np.random.Generator, weights: list[float]) -> int:
    arr = np.asarray(weights, dtype=float)
    probs = arr / arr.sum()
    return int(rng.choice(len(weights), p=probs))


def _build_basket(
    rng: np.random.Generator,
    channel_id: str,
    config: DomainConfig,
    mains_and_combos: list[MenuItemConfig],
    sides: list[MenuItemConfig],
    drinks: list[MenuItemConfig],
    desserts: list[MenuItemConfig],
    items_map: dict[str, MenuItemConfig],
) -> dict[str, int]:
    basket: dict[str, int] = {}

    def add_item(item_id: str, qty: int = 1) -> None:
        basket[item_id] = basket.get(item_id, 0) + qty

    # 1. Item âncora (Burger ou Combo)
    main_idx = _weighted_choice_idx(rng, [i.base_weight for i in mains_and_combos])
    primary = mains_and_combos[main_idx]
    add_item(primary.id)

    # Pedido para 2+ pessoas (segundo burger quando não for combo casal)
    if primary.id != "CMB-02" and rng.random() < 0.22:
        burgers = [i for i in mains_and_combos if i.cross_sell_group == "main"]
        second_idx = _weighted_choice_idx(rng, [i.base_weight for i in burgers])
        add_item(burgers[second_idx].id)

    cross_cfg = config.simulation.anomalies.cross_sell_gap
    is_whatsapp_penalty = (
        cross_cfg.enabled and channel_id == cross_cfg.underexploited_channel
    )
    penalty_factor = (
        1.0 - cross_cfg.whatsapp_attachment_penalty if is_whatsapp_penalty else 1.0
    )

    # 2. Afinidades dirigidas (Market Basket)
    if cross_cfg.enabled:
        for pair in cross_cfg.pairs:
            if pair.antecedent in basket and pair.consequent not in basket:
                prob = pair.lift_boost_prob * penalty_factor
                if rng.random() < prob:
                    add_item(pair.consequent)

    # 3. Complementos orgânicos (acompanhamento, bebida e sobremesa)
    has_combo = any(items_map[iid].cross_sell_group == "combo" for iid in basket)
    has_side = any(items_map[iid].cross_sell_group == "side" for iid in basket)
    has_drink = any(items_map[iid].cross_sell_group == "drink" for iid in basket)

    side_prob = (0.14 if has_combo else 0.28) * (0.75 if is_whatsapp_penalty else 1.0)
    if not has_side and rng.random() < side_prob:
        side_idx = _weighted_choice_idx(rng, [i.base_weight for i in sides])
        add_item(sides[side_idx].id)

    drink_prob = (0.20 if has_combo else 0.42) * (0.80 if is_whatsapp_penalty else 1.0)
    if not has_drink and rng.random() < drink_prob:
        drink_idx = _weighted_choice_idx(rng, [i.base_weight for i in drinks])
        add_item(drinks[drink_idx].id)

    dessert_prob = 0.14 * (0.70 if is_whatsapp_penalty else 1.0)
    if rng.random() < dessert_prob:
        dessert_idx = _weighted_choice_idx(rng, [i.base_weight for i in desserts])
        add_item(desserts[dessert_idx].id)

    return basket


def generate_synthetic_datasets(
    config: DomainConfig,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    sim = config.simulation.simulation
    anomalies = config.simulation.anomalies
    rng = np.random.default_rng(sim.seed)

    items_map = config.items_by_id()
    mains_and_combos = [
        i for i in config.cardapio.items if i.cross_sell_group in {"main", "combo"}
    ]
    sides = [i for i in config.cardapio.items if i.cross_sell_group == "side"]
    drinks = [i for i in config.cardapio.items if i.cross_sell_group == "drink"]
    desserts = [i for i in config.cardapio.items if i.cross_sell_group == "dessert"]

    channel_ids = list(config.simulation.channels.keys())
    channel_weights = [config.simulation.channels[cid].share for cid in channel_ids]

    hours = sorted(config.simulation.seasonality.hourly_weights.keys())
    hour_weights = [config.simulation.seasonality.hourly_weights[h] for h in hours]

    neighborhoods: list[NeighborhoodConfig] = config.bairros.neighborhoods
    # Demanda observada reflete potencial multiplicado pela penetração atual
    neighborhood_weights = [
        nb.potential_index * nb.current_penetration for nb in neighborhoods
    ]

    leak_items = set(anomalies.ifood_margin_leak.target_items)
    bottleneck_items = set(anomalies.peak_kitchen_bottleneck.bottleneck_items)
    high_delay_nbs = set(anomalies.geo_imbalance.high_delay_neighborhoods)

    order_rows: list[dict] = []
    item_rows: list[dict] = []
    order_seq = 1

    for day_offset in range(sim.days):
        current_date = sim.start_date + timedelta(days=day_offset)
        weekday = current_date.weekday()
        weekday_mult = config.simulation.seasonality.weekday_multipliers[weekday]
        trend_mult = 1.0 + (sim.growth_trend_daily * day_offset)

        expected_orders = sim.base_daily_orders * weekday_mult * trend_mult
        daily_orders = max(10, int(rng.poisson(expected_orders)))

        for _ in range(daily_orders):
            order_id = f"ORD-{order_seq:06d}"
            order_seq += 1

            hour = hours[_weighted_choice_idx(rng, hour_weights)]
            minute = int(rng.integers(0, 60))
            second = int(rng.integers(0, 60))
            order_dt = datetime(
                current_date.year,
                current_date.month,
                current_date.day,
                hour,
                minute,
                second,
            )

            channel_id = channel_ids[_weighted_choice_idx(rng, channel_weights)]
            channel_cfg = config.simulation.channels[channel_id]
            is_delivery = channel_id != "balcao_salao"

            nb: NeighborhoodConfig | None = None
            if is_delivery:
                nb = neighborhoods[_weighted_choice_idx(rng, neighborhood_weights)]

            basket = _build_basket(
                rng=rng,
                channel_id=channel_id,
                config=config,
                mains_and_combos=mains_and_combos,
                sides=sides,
                drinks=drinks,
                desserts=desserts,
                items_map=items_map,
            )

            # --- RECEITAS E CUSTOS DOS ITENS ---
            items_gross_revenue = 0.0
            cmv_total = 0.0
            total_qty = 0
            food_qty = 0
            max_prep_min = 0

            for item_id, qty in basket.items():
                item_cfg = items_map[item_id]
                unit_price = (
                    item_cfg.price_ifood
                    if channel_id == "ifood"
                    else item_cfg.price_balcao
                )
                line_revenue = round(unit_price * qty, 2)
                line_cmv = round(item_cfg.cmv * qty, 2)

                items_gross_revenue += line_revenue
                cmv_total += line_cmv
                total_qty += qty
                if item_cfg.cross_sell_group != "drink":
                    food_qty += qty
                if item_cfg.prep_time_min > max_prep_min:
                    max_prep_min = item_cfg.prep_time_min

                item_rows.append(
                    {
                        "order_id": order_id,
                        "order_date": current_date.isoformat(),
                        "channel_id": channel_id,
                        "item_id": item_id,
                        "item_name": item_cfg.name,
                        "category": item_cfg.category,
                        "quantity": qty,
                        "unit_price": unit_price,
                        "unit_cmv": item_cfg.cmv,
                        "line_revenue": line_revenue,
                        "line_cmv": line_cmv,
                    }
                )

            has_leak_item = any(iid in leak_items for iid in basket)
            has_bottleneck_item = any(iid in bottleneck_items for iid in basket)

            # --- FRETE, EMBALAGEM, CUPONS E TAXAS ---
            distance_km = nb.distance_km if nb else 0.0
            delivery_fee_charged = nb.delivery_fee if nb else 0.0
            courier_cost = (
                round(distance_km * channel_cfg.courier_cost_per_km, 2)
                if is_delivery
                else 0.0
            )

            packaging_base = config.cardapio.metadata.packaging_cost_default
            packaging_cost = (
                round(packaging_base * max(1, food_qty), 2)
                if is_delivery
                else round(0.50 * max(1, food_qty), 2)
            )

            promo_discount = 0.0
            if (
                anomalies.ifood_margin_leak.enabled
                and channel_id == anomalies.ifood_margin_leak.target_channel
                and has_leak_item
            ):
                promo_discount = round(
                    items_gross_revenue
                    * anomalies.ifood_margin_leak.extra_promo_discount_pct,
                    2,
                )
                if rng.random() < anomalies.ifood_margin_leak.free_delivery_promo_prob:
                    delivery_fee_charged = 0.0

            coupon_cost = 0.0
            if rng.random() < channel_cfg.subsidized_coupon_prob:
                coupon_cost = min(
                    channel_cfg.subsidized_coupon_value,
                    round(items_gross_revenue * 0.35, 2),
                )

            gross_revenue = round(items_gross_revenue + delivery_fee_charged, 2)
            net_billed = max(0.0, gross_revenue - promo_discount - coupon_cost)
            commission_cost = round(gross_revenue * channel_cfg.commission_rate, 2)
            payment_fee_cost = round(net_billed * channel_cfg.payment_fee_rate, 2)
            delivery_subsidy = round(max(0.0, courier_cost - delivery_fee_charged), 2)

            net_profit = round(
                gross_revenue
                - promo_discount
                - coupon_cost
                - commission_cost
                - payment_fee_cost
                - cmv_total
                - packaging_cost
                - courier_cost,
                2,
            )

            # --- OPERAÇÃO, GARGALOS, CANCELAMENTO E AVALIAÇÃO ---
            is_peak = (
                anomalies.peak_kitchen_bottleneck.enabled
                and weekday in anomalies.peak_kitchen_bottleneck.weekdays
                and hour in anomalies.peak_kitchen_bottleneck.hours
            )

            prep_time = max_prep_min + 1.4 * max(0, total_qty - 1) + rng.normal(0.0, 1.8)
            if is_peak:
                prep_time += float(rng.uniform(4.0, 8.0))
                if has_bottleneck_item:
                    prep_time += (
                        anomalies.peak_kitchen_bottleneck.extra_prep_delay_min
                        * float(rng.uniform(0.80, 1.25))
                    )
            prep_time = round(max(4.0, float(prep_time)), 1)

            delivery_time = 0.0
            if nb is not None:
                delivery_time = nb.avg_delivery_min + float(rng.normal(0.0, 3.2))
                if (
                    anomalies.geo_imbalance.enabled
                    and nb.id in high_delay_nbs
                    and hour in anomalies.peak_kitchen_bottleneck.hours
                ):
                    delivery_time += (
                        anomalies.geo_imbalance.peak_delivery_delay_extra_min
                        * float(rng.uniform(0.75, 1.25))
                    )
                delivery_time = round(max(8.0, delivery_time), 1)

            total_time = round(prep_time + delivery_time, 1)

            cancel_prob = nb.cancel_rate_base if nb is not None else 0.010
            if is_peak and has_bottleneck_item:
                cancel_prob *= anomalies.peak_kitchen_bottleneck.cancel_rate_multiplier
            elif is_peak:
                cancel_prob *= 1.45
            if total_time >= 60:
                cancel_prob = min(0.45, cancel_prob + 0.14)
            elif total_time >= 45:
                cancel_prob = min(0.35, cancel_prob + 0.06)

            is_canceled = bool(rng.random() < min(0.65, cancel_prob))

            rating: float | None = None
            if not is_canceled:
                base_rating = 4.82 + float(rng.normal(0.0, 0.22))
                if is_peak and has_bottleneck_item:
                    base_rating -= anomalies.peak_kitchen_bottleneck.rating_penalty * float(
                        rng.uniform(0.65, 1.10)
                    )
                if total_time > 45:
                    base_rating -= min(1.5, (total_time - 45.0) * 0.045)
                rating = round(float(np.clip(base_rating, 1.0, 5.0)), 1)

            order_rows.append(
                {
                    "order_id": order_id,
                    "order_datetime": order_dt.isoformat(),
                    "order_date": current_date.isoformat(),
                    "weekday": weekday,
                    "hour": hour,
                    "channel_id": channel_id,
                    "neighborhood_id": nb.id if nb is not None else None,
                    "distance_km": distance_km,
                    "is_canceled": is_canceled,
                    "items_count": total_qty,
                    "items_gross_revenue": round(items_gross_revenue, 2),
                    "delivery_fee_charged": round(delivery_fee_charged, 2),
                    "gross_revenue": gross_revenue,
                    "promo_discount": promo_discount,
                    "coupon_cost": coupon_cost,
                    "commission_cost": commission_cost,
                    "payment_fee_cost": payment_fee_cost,
                    "cmv_total": round(cmv_total, 2),
                    "packaging_cost": packaging_cost,
                    "courier_cost": courier_cost,
                    "delivery_subsidy": delivery_subsidy,
                    "net_profit": net_profit,
                    "prep_time_min": prep_time,
                    "delivery_time_min": delivery_time,
                    "total_time_min": total_time,
                    "rating": rating,
                    "has_bottleneck_item": has_bottleneck_item,
                    "has_margin_leak_item": has_leak_item,
                }
            )

    orders_df = pd.DataFrame(order_rows)
    items_df = pd.DataFrame(item_rows)
    return orders_df, items_df


def export_raw_csvs(
    orders_df: pd.DataFrame,
    items_df: pd.DataFrame,
    output_dir: Path | None = None,
) -> tuple[Path, Path]:
    target_dir = output_dir or (
        Path(__file__).resolve().parents[3] / "data" / "raw"
    )
    target_dir.mkdir(parents=True, exist_ok=True)

    orders_path = target_dir / "orders.csv"
    items_path = target_dir / "order_items.csv"

    orders_df.to_csv(orders_path, index=False)
    items_df.to_csv(items_path, index=False)
    return orders_path, items_path