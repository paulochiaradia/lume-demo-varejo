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


def _build_item_recommendation(
    item: MenuItemConfig,
    quadrant: MenuQuadrant,
    ifood_margin_pct: float,
    is_bottleneck: bool,
    is_top_contributor: bool,
) -> tuple[str | None, str]:
    if is_top_contributor and is_bottleneck:
        return (
            "Alto lucro • Gargalo de preparo",
            "Líder em contribuição total: manter em destaque, mas pré-finalizar "
            "mise en place antes das 19h30 (sex/sáb) e travar cupons cumulativos no iFood.",
        )
    if is_bottleneck and ifood_margin_pct < 28.0:
        return (
            "Margem iFood crítica • Gargalo",
            "Reajustar preço no iFood, revisar ficha técnica, bloquear cupons e "
            "adiantar pré-preparo antes do horário de pico.",
        )
    if is_bottleneck:
        return (
            "Gargalo de preparo",
            "Avaliar simplificação de montagem no horário de pico ou restringir a dias de menor fluxo.",
        )
    if quadrant == "star":
        return (
            None,
            "Manter em destaque no topo do cardápio e usar como âncora de combos.",
        )
    if quadrant == "plowhorse":
        if ifood_margin_pct < 28.0:
            return (
                "Atenção na margem iFood",
                "Reajustar preço no iFood e travar cupons neste item para proteger a margem.",
            )
        return (
            None,
            "Alto giro: parear com adicionais de alta contribuição (batatas e Soda Italiana).",
        )
    if quadrant == "puzzle":
        return (
            "Ideal para campanha (seg–qua)",
            "Alta rentabilidade com baixo giro: priorizar em stories do influenciador, "
            "foto hero e sugestão ativa no WhatsApp.",
        )
    return (
        "Baixo retorno operacional",
        "Avaliar simplificação da receita, oferta restrita a seg–qua ou substituição.",
    )


def analyze_menu(
    orders_df: pd.DataFrame, items_df: pd.DataFrame, config: DomainConfig
) -> MenuSection:
    ok_ids = set(orders_df.loc[~orders_df["is_canceled"], "order_id"])
    ok_items = items_df[items_df["order_id"].isin(ok_ids)].copy()
    months = config.simulation.simulation.days / 30.0

    ifood_cfg = config.simulation.channels["ifood"]
    ifood_take_rate = ifood_cfg.commission_rate + ifood_cfg.payment_fee_rate
    bottleneck_ids = set(config.simulation.anomalies.peak_kitchen_bottleneck.bottleneck_items)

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

        total_contrib = revenue - cmv_total
        unit_margin = (
            (total_contrib / units) if units > 0 else (item.price_balcao - item.cmv)
        )
        margin_pct = ((total_contrib / revenue) * 100.0) if revenue > 0 else 0.0
        ifood_net_unit = item.price_ifood * (1.0 - ifood_take_rate) - item.cmv
        ifood_margin_pct = (ifood_net_unit / item.price_ifood) * 100.0

        preliminary.append(
            {
                "item": item,
                "units_sold": units,
                "revenue": revenue,
                "total_contrib": total_contrib,
                "unit_margin": unit_margin,
                "margin_pct": margin_pct,
                "ifood_margin_pct": ifood_margin_pct,
            }
        )

    avg_units = sum(p["units_sold"] for p in preliminary) / max(1, len(preliminary))
    avg_unit_margin_brl = sum(p["unit_margin"] for p in preliminary) / max(
        1, len(preliminary)
    )
    avg_margin_pct = sum(p["margin_pct"] for p in preliminary) / max(
        1, len(preliminary)
    )
    avg_total_contrib = sum(p["total_contrib"] for p in preliminary) / max(
        1, len(preliminary)
    )

    # Benchmark ponderado de margem unitária (R$) por categoria (engenharia de cardápio Kasavana & Smith)
    cat_weighted_margin: dict[str, float] = {}
    categories = {p["item"].category for p in preliminary}
    for cat in categories:
        cat_rows = [p for p in preliminary if p["item"].category == cat]
        cat_units = sum(r["units_sold"] for r in cat_rows)
        cat_contrib = sum(r["total_contrib"] for r in cat_rows)
        cat_weighted_margin[cat] = (
            (cat_contrib / cat_units) if cat_units > 0 else avg_unit_margin_brl
        )

    menu_metrics: list[MenuItemMetric] = []
    for p in preliminary:
        item: MenuItemConfig = p["item"]
        is_bottleneck = item.id in bottleneck_ids
        is_top_contributor = p["total_contrib"] >= avg_total_contrib * 1.45

        # Relevância comercial: volume >= média OU contribuição total bem acima da média (ex.: Combo Casal)
        high_pop = (p["units_sold"] >= avg_units) or is_top_contributor

        # Rentabilidade unitária em R$: acima da média global em R$/un OU acima do benchmark da categoria
        if item.category == "Combos":
            high_unit_margin = p["unit_margin"] >= avg_unit_margin_brl
        elif item.category == "Sobremesas":
            high_unit_margin = p["margin_pct"] >= 65.0
        elif item.category == "Burgers":
            high_unit_margin = p["unit_margin"] >= cat_weighted_margin[item.category]
        else:
            high_unit_margin = p["unit_margin"] >= cat_weighted_margin[item.category]

        if high_pop and high_unit_margin:
            quadrant: MenuQuadrant = "star"
        elif high_pop and not high_unit_margin:
            quadrant = "plowhorse"
        elif not high_pop and high_unit_margin:
            quadrant = "puzzle"
        else:
            quadrant = "dog"

        op_tag, rec_text = _build_item_recommendation(
            item=item,
            quadrant=quadrant,
            ifood_margin_pct=p["ifood_margin_pct"],
            is_bottleneck=is_bottleneck,
            is_top_contributor=is_top_contributor,
        )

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
                total_contribution=round(p["total_contrib"], 2),
                prep_time_min=float(item.prep_time_min),
                contribution_per_prep_min=round(
                    p["unit_margin"] / item.prep_time_min, 2
                ),
                quadrant=quadrant,
                is_prep_bottleneck=is_bottleneck,
                operational_tag=op_tag,
                recommendation=rec_text,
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
            (~orders_df["is_canceled"])
            & (orders_df["channel_id"] == "whatsapp_proprio"),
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

            rules = rules[
                rules["ant_id"].map(
                    lambda iid: items_map[iid].cross_sell_group in {"main", "combo"}
                )
                & rules["cons_id"].map(
                    lambda iid: items_map[iid].cross_sell_group
                    in {"side", "drink", "dessert"}
                )
            ]

            for _, r in rules.iterrows():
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

                gap_ratio = max(0.0, (overall_att - wpp_att) / 100.0) * 0.75
                extra_units_monthly = (wpp_ant_orders / months) * gap_ratio
                incremental_monthly_rev = extra_units_monthly * cons_item.price_balcao
                # Contribuição incremental do adicional no WhatsApp (preço - CMV - taxa 1,8%)
                wpp_fee = config.simulation.channels["whatsapp_proprio"].payment_fee_rate
                unit_wpp_contrib = max(
                    0.0, cons_item.price_balcao * (1.0 - wpp_fee) - cons_item.cmv
                )
                incremental_monthly_contrib = extra_units_monthly * unit_wpp_contrib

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
                        incremental_monthly_contribution_brl=round(
                            max(0.0, incremental_monthly_contrib), 2
                        ),
                        suggested_action=(
                            f"Oferecer {cons_item.name} automaticamente no fechamento "
                            f"do WhatsApp ao selecionar {ant_item.name}."
                        ),
                    )
                )

    # Ordena pelo impacto financeiro mensal (do maior ganho para o menor) e mantém top 6
    cross_sell_rules.sort(
        key=lambda r: (r.incremental_monthly_revenue_brl, r.lift), reverse=True
    )
    top_rules = cross_sell_rules[:6]

    total_cs_rev = round(sum(r.incremental_monthly_revenue_brl for r in top_rules), 2)
    total_cs_contrib = round(
        sum(r.incremental_monthly_contribution_brl for r in top_rules), 2
    )

    return MenuSection(
        avg_units_threshold=round(avg_units, 1),
        avg_unit_margin_brl_threshold=round(avg_unit_margin_brl, 2),
        avg_margin_pct_threshold=round(avg_margin_pct, 1),
        cross_sell_total_monthly_revenue_brl=total_cs_rev,
        cross_sell_total_monthly_contribution_brl=total_cs_contrib,
        items=sorted(menu_metrics, key=lambda m: m.total_contribution, reverse=True),
        cross_sell_rules=top_rules,
    )