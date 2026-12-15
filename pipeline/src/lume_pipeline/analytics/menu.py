from __future__ import annotations

import pandas as pd
from mlxtend.frequent_patterns import association_rules, fpgrowth

from lume_pipeline.domain.schemas import (
    CrossSellRule,
    MenuItemMetric,
    MenuQuadrant,
    MenuSection,
)
from lume_pipeline.models.config import DomainConfig, MenuItemConfig


def _run_association_rules(
    freq_items: pd.DataFrame, num_itemsets: int
) -> pd.DataFrame:
    try:
        return association_rules(
            freq_items, metric="lift", min_threshold=1.10, num_itemsets=num_itemsets
        )
    except TypeError:
        return association_rules(freq_items, metric="lift", min_threshold=1.10)


def _recommend_for_quadrant(
    item: MenuItemConfig, quadrant: MenuQuadrant, ifood_margin_pct: float
) -> str:
    if quadrant == "star":
        return "Manter em destaque no topo do cardápio e usar como âncora de combos."
    if quadrant == "plowhorse":
        if ifood_margin_pct < 28.0:
            return (
                "Reajustar preço no iFood, revisar ficha técnica e travar cupons "
                "neste item para estancar vazamento de margem."
            )
        return "Testar pequeno reajuste de preço ou parear com adicional de margem alta."
    if quadrant == "puzzle":
        return (
            "Item de alta rentabilidade subexplorado: destacar com foto hero, "
            "sugestão ativa no WhatsApp e oferta em combo."
        )
    return "Avaliar simplificação de preparo, venda apenas em dias fracos ou substituição."


def analyze_menu(
    orders_df: pd.DataFrame, items_df: pd.DataFrame, config: DomainConfig
) -> MenuSection:
    ok_ids = set(orders_df.loc[~orders_df["is_canceled"], "order_id"])
    ok_items = items_df[items_df["order_id"].isin(ok_ids)].copy()
    months = config.simulation.simulation.days / 30.0

    ifood_cfg = config.simulation.channels["ifood"]
    ifood_take_rate = ifood_cfg.commission_rate + ifood_cfg.payment_fee_rate

    grouped = (
        ok_items.groupby("item_id", as_index=False)
        .agg(
            units_sold=("quantity", "sum"),
            revenue=("line_revenue", "sum"),
            cmv_total=("line_cmv", "sum"),
        )
        .set_index("item_id")
    )

    preliminary: list[dict] = []
    for item in config.cardapio.items:
        if item.id in grouped.index:
            row = grouped.loc[item.id]
            units = int(row["units_sold"])
            revenue = float(row["revenue"])
            cmv_total = float(row["cmv_total"])
        else:
            units, revenue, cmv_total = 0, 0.0, 0.0

        total_profit = revenue - cmv_total
        unit_margin = (total_profit / units) if units > 0 else (item.price_balcao - item.cmv)
        margin_pct = ((total_profit / revenue) * 100.0) if revenue > 0 else 0.0
        ifood_net_unit = item.price_ifood * (1.0 - ifood_take_rate) - item.cmv
        ifood_margin_pct = (ifood_net_unit / item.price_ifood) * 100.0

        preliminary.append(
            {
                "item": item,
                "units_sold": units,
                "revenue": revenue,
                "total_profit": total_profit,
                "unit_margin": unit_margin,
                "margin_pct": margin_pct,
                "ifood_margin_pct": ifood_margin_pct,
            }
        )

    avg_units = sum(p["units_sold"] for p in preliminary) / max(1, len(preliminary))
    avg_margin = sum(p["margin_pct"] for p in preliminary) / max(1, len(preliminary))

    menu_metrics: list[MenuItemMetric] = []
    for p in preliminary:
        item: MenuItemConfig = p["item"]
        high_pop = p["units_sold"] >= avg_units
        high_margin = p["margin_pct"] >= avg_margin

        if high_pop and high_margin:
            quadrant: MenuQuadrant = "star"
        elif high_pop and not high_margin:
            quadrant = "plowhorse"
        elif not high_pop and high_margin:
            quadrant = "puzzle"
        else:
            quadrant = "dog"

        menu_metrics.append(
            MenuItemMetric(
                item_id=item.id,
                name=item.name,
                category=item.category,
                price_balcao=item.price_balcao,
                price_ifood=item.price_ifood,
                cmv=item.cmv,
                unit_contribution_margin=round(p["unit_margin"], 2),
                margin_pct=round(p["margin_pct"], 1),
                ifood_margin_pct=round(p["ifood_margin_pct"], 1),
                units_sold=p["units_sold"],
                revenue=round(p["revenue"], 2),
                total_profit=round(p["total_profit"], 2),
                prep_time_min=float(item.prep_time_min),
                profit_per_prep_min=round(p["unit_margin"] / item.prep_time_min, 2),
                quadrant=quadrant,
                recommendation=_recommend_for_quadrant(
                    item, quadrant, p["ifood_margin_pct"]
                ),
            )
        )

    # --- MARKET BASKET ANALYSIS (FP-GROWTH) ---
    items_map = config.items_by_id()
    basket_matrix = (
        ok_items.groupby(["order_id", "item_id"])["quantity"]
        .sum()
        .unstack(fill_value=0)
        .gt(0)
    )

    wpp_order_ids = set(
        orders_df.loc[
            (~orders_df["is_canceled"]) & (orders_df["channel_id"] == "whatsapp_proprio"),
            "order_id",
        ]
    )
    wpp_basket = basket_matrix.loc[basket_matrix.index.intersection(wpp_order_ids)]

    cross_sell_rules: list[CrossSellRule] = []
    if len(basket_matrix) > 0:
        freq_items = fpgrowth(basket_matrix, min_support=0.012, use_colnames=True)
        if not freq_items.empty:
            rules = _run_association_rules(freq_items, num_itemsets=len(basket_matrix))
            rules = rules[
                (rules["antecedents"].map(len) == 1)
                & (rules["consequents"].map(len) == 1)
            ].copy()

            rules["ant_id"] = rules["antecedents"].map(lambda s: next(iter(s)))
            rules["cons_id"] = rules["consequents"].map(lambda s: next(iter(s)))

            # Mantém apenas regras acionáveis: prato principal/combo -> adicional/bebida/sobremesa
            rules = rules[
                rules["ant_id"].map(
                    lambda iid: items_map[iid].cross_sell_group in {"main", "combo"}
                )
                & rules["cons_id"].map(
                    lambda iid: items_map[iid].cross_sell_group
                    in {"side", "drink", "dessert"}
                )
            ].sort_values(by=["lift", "confidence"], ascending=False)

            for _, r in rules.head(6).iterrows():
                ant_id = str(r["ant_id"])
                cons_id = str(r["cons_id"])
                ant_item = items_map[ant_id]
                cons_item = items_map[cons_id]

                overall_att = float(r["confidence"]) * 100.0

                wpp_att = 0.0
                wpp_ant_orders = 0
                if ant_id in wpp_basket.columns and cons_id in wpp_basket.columns:
                    ant_mask = wpp_basket[ant_id]
                    wpp_ant_orders = int(ant_mask.sum())
                    if wpp_ant_orders > 0:
                        both = int((ant_mask & wpp_basket[cons_id]).sum())
                        wpp_att = (both / wpp_ant_orders) * 100.0

                # Potencial mensal ao fechar 75% do gap de oferta ativa no WhatsApp
                gap_ratio = max(0.0, (overall_att - wpp_att) / 100.0) * 0.75
                incremental_monthly_rev = (
                    (wpp_ant_orders / months) * gap_ratio * cons_item.price_balcao
                )

                cross_sell_rules.append(
                    CrossSellRule(
                        antecedent_id=ant_id,
                        antecedent_name=ant_item.name,
                        consequent_id=cons_id,
                        consequent_name=cons_item.name,
                        support=round(float(r["support"]), 4),
                        confidence=round(float(r["confidence"]), 4),
                        lift=round(float(r["lift"]), 2),
                        overall_attachment_pct=round(overall_att, 1),
                        whatsapp_attachment_pct=round(wpp_att, 1),
                        incremental_monthly_revenue_brl=round(
                            max(0.0, incremental_monthly_rev), 2
                        ),
                        suggested_action=(
                            f"Configurar upsell automático de {cons_item.name} no "
                            f"WhatsApp ao adicionar {ant_item.name} ao carrinho."
                        ),
                    )
                )

    return MenuSection(
        avg_units_threshold=round(avg_units, 1),
        avg_margin_pct_threshold=round(avg_margin, 1),
        items=sorted(menu_metrics, key=lambda m: m.total_profit, reverse=True),
        cross_sell_rules=cross_sell_rules,
    )