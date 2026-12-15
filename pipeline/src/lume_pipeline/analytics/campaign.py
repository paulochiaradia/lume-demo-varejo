from __future__ import annotations

import pandas as pd

from lume_pipeline.domain.schemas import (
    CampaignPlanItem,
    CampaignRoiDefaults,
    CampaignSection,
    FinanceSection,
    GeomarketingSection,
    MenuSection,
    MonTueBenchmark,
    PuzzleHeroItem,
    WeekdayCapacityMetric,
)
from lume_pipeline.models.config import DomainConfig
from lume_pipeline.utils.formatting import fmt_brl, fmt_num, fmt_pct

WEEKDAY_LABELS = {
    0: "Seg",
    1: "Ter",
    2: "Qua",
    3: "Qui",
    4: "Sex",
    5: "Sáb",
    6: "Dom",
}


def analyze_campaign(
    orders_df: pd.DataFrame,
    config: DomainConfig,
    finance: FinanceSection,
    menu: MenuSection,
    geomarketing: GeomarketingSection,
) -> CampaignSection:
    df = orders_df.copy()
    ok = df[~df["is_canceled"]]
    contrib_ratio = (
        float(ok["net_profit"].sum() / ok["gross_revenue"].sum())
        if ok["gross_revenue"].sum() > 0
        else 0.35
    )

    # --- CAPACIDADE OCIOSA POR DIA DA SEMANA ---
    daily_ok = (
        ok.groupby(["order_date", "weekday"], as_index=False)
        .agg(
            gross_revenue=("gross_revenue", "sum"),
            orders=("order_id", "count"),
        )
    )

    weekday_capacity: list[WeekdayCapacityMetric] = []
    wd_avg_rev: dict[int, float] = {}

    for wd in range(7):
        wd_days = daily_ok[daily_ok["weekday"] == wd]
        wd_all = df[df["weekday"] == wd]

        avg_rev = float(wd_days["gross_revenue"].mean()) if len(wd_days) > 0 else 0.0
        avg_ord = float(wd_days["orders"].mean()) if len(wd_days) > 0 else 0.0
        avg_prep = float(wd_all["prep_time_min"].mean()) if len(wd_all) > 0 else 0.0
        cancel_pct = (
            float(wd_all["is_canceled"].mean() * 100.0) if len(wd_all) > 0 else 0.0
        )

        wd_avg_rev[wd] = avg_rev
        weekday_capacity.append(
            WeekdayCapacityMetric(
                weekday=wd,
                weekday_label=WEEKDAY_LABELS[wd],
                avg_daily_revenue_brl=round(avg_rev, 2),
                avg_daily_orders=round(avg_ord, 1),
                avg_prep_min=round(avg_prep, 1),
                cancel_rate_pct=round(cancel_pct, 1),
                is_idle_capacity=wd in {0, 1, 2},
            )
        )

    # Ilustração: levar segunda e terça ao patamar de quarta (4,33 semanas/mês)
    mon_rev = wd_avg_rev.get(0, 0.0)
    tue_rev = wd_avg_rev.get(1, 0.0)
    wed_rev = wd_avg_rev.get(2, 0.0)
    sat_rev = wd_avg_rev.get(5, 0.0)

    extra_weekly_rev = max(0.0, wed_rev - mon_rev) + max(0.0, wed_rev - tue_rev)
    extra_monthly_rev = extra_weekly_rev * 4.33
    extra_monthly_contrib = extra_monthly_rev * contrib_ratio

    benchmark = MonTueBenchmark(
        mon_avg_revenue_brl=round(mon_rev, 2),
        tue_avg_revenue_brl=round(tue_rev, 2),
        wed_avg_revenue_brl=round(wed_rev, 2),
        sat_avg_revenue_brl=round(sat_rev, 2),
        extra_monthly_revenue_brl=round(extra_monthly_rev, 2),
        extra_monthly_contribution_brl=round(extra_monthly_contrib, 2),
    )

    # --- ITENS PUZZLE (ALTA MARGEM, BAIXO GIRO) PARA CONTEÚDO ---
    angle_by_cat = {
        "Burgers": "Reel de bastidores na chapa + oferta exclusiva no WhatsApp (seg–qua).",
        "Bebidas": "Close visual refrescante como upsell com margem acima de 80%.",
        "Sobremesas": "Stories de sobremesa compartilhável para elevar o ticket médio no meio da semana.",
        "Acompanhamentos": "Combo entrada + burger em vídeo curto com foco em crocância.",
    }

    puzzle_items = [
        PuzzleHeroItem(
            item_id=item.item_id,
            name=item.name,
            category=item.category,
            unit_contribution_margin=item.unit_contribution_margin,
            margin_pct=item.margin_pct,
            units_sold=item.units_sold,
            suggested_angle=angle_by_cat.get(
                item.category,
                "Destaque em stories com link direto para o cardápio próprio.",
            ),
        )
        for item in menu.items
        if item.quadrant == "puzzle"
    ]
    puzzle_items.sort(key=lambda i: i.unit_contribution_margin, reverse=True)

    # --- PARÂMETROS DE CANAL & CAMPANHAS RECOMENDADAS ---
    wpp_contrib = finance.simulator.whatsapp_avg_contribution_per_order
    ifood_contrib = finance.simulator.ifood_avg_contribution_per_order
    incremental_per_order = max(0.0, wpp_contrib - ifood_contrib)

    blue_sorted = sorted(
        [n for n in geomarketing.neighborhoods if n.opportunity_tag == "blue_ocean"],
        key=lambda n: n.blue_ocean_score,
        reverse=True,
    )
    core_sorted = sorted(
        [n for n in geomarketing.neighborhoods if n.opportunity_tag == "core"],
        key=lambda n: n.gross_revenue,
        reverse=True,
    )

    top_blue_1 = blue_sorted[0] if len(blue_sorted) > 0 else geomarketing.neighborhoods[0]
    top_blue_2 = blue_sorted[1] if len(blue_sorted) > 1 else top_blue_1
    top_core = core_sorted[0] if len(core_sorted) > 0 else geomarketing.neighborhoods[0]

    chicken_name = next(
        (i.name for i in puzzle_items if i.item_id == "BRG-04"),
        puzzle_items[0].name if puzzle_items else "Chicken Crispy",
    )
    soda_name = next(
        (i.name for i in puzzle_items if i.item_id == "BEB-02"),
        "Soda Italiana Frutas Vermelhas",
    )
    brownie_name = next(
        (i.name for i in puzzle_items if i.item_id == "SOB-01"),
        "Brownie Quente com Sorvete",
    )
    onion_name = next(
        (i.name for i in puzzle_items if i.item_id == "ACP-03"),
        "Onion Rings Artesanais",
    )

    campaigns = [
        CampaignPlanItem(
            id="camp-seg-ter-esplanada",
            title="Segunda & Terça do Canal Próprio (Ociosidade + Oceano Azul)",
            target_days="Segunda e Terça (18h–22h)",
            target_neighborhood=f"{top_blue_1.name} e entorno",
            hero_items=[chicken_name, soda_name],
            coupon_code="LUME-SEG10",
            utm_campaign="influenciador_seg_ter_esplanada",
            target_channel="WhatsApp / Cardápio Próprio",
            target_monthly_orders=70,
            estimated_monthly_contribution_brl=round(70 * wpp_contrib, 2),
            rationale=(
                f"Segunda e terça operam com metade da demanda de sábado e preparo folgado; "
                f"{top_blue_1.name} lidera o score Oceano Azul ajustado ({fmt_num(top_blue_1.blue_ocean_score, 1)}) "
                f"com entrega de {fmt_num(top_blue_1.avg_delivery_min, 0)} min e penetração de "
                f"{fmt_pct(top_blue_1.current_penetration * 100, 0)}."
            ),
        ),
        CampaignPlanItem(
            id="camp-qua-combo-puzzle",
            title="Quarta Gourmet — Combo Margem Alta no WhatsApp",
            target_days="Quarta-feira (18h–22h)",
            target_neighborhood=f"{top_blue_2.name} (pedido mínimo R$ 55)",
            hero_items=[onion_name, brownie_name],
            coupon_code="LUME-QUAHERO",
            utm_campaign="influenciador_qua_combo_puzzle",
            target_channel="WhatsApp / Cardápio Próprio",
            target_monthly_orders=50,
            estimated_monthly_contribution_brl=round(50 * wpp_contrib, 2),
            rationale=(
                f"Promove itens puzzle de alta margem com pedido mínimo para diluir o frete "
                f"em {top_blue_2.name} (saldo atual de {fmt_brl(top_blue_2.net_delivery_margin_per_order)}/pedido) "
                f"sem pressionar a chapa de sexta e sábado."
            ),
        ),
        CampaignPlanItem(
            id="camp-migracao-vip-core",
            title="Resgate VIP — Do iFood para o WhatsApp no Core",
            target_days="Segunda a Quinta",
            target_neighborhood=f"{top_core.name} e Centro",
            hero_items=[soda_name, "Brava Duplo Bacon"],
            coupon_code="LUME-VIPWPP",
            utm_campaign="influenciador_vip_whatsapp_core",
            target_channel="WhatsApp / Cardápio Próprio",
            target_monthly_orders=80,
            estimated_monthly_contribution_brl=round(80 * incremental_per_order, 2),
            rationale=(
                f"Na base consolidada ({top_core.name}/Centro, entrega em ~19 min), "
                f"cada pedido migrado do iFood para o WhatsApp gera +{fmt_brl(incremental_per_order)} "
                f"extras de contribuição sem custo adicional de cozinha."
            ),
        ),
    ]

    roi_defaults = CampaignRoiDefaults(
        default_extra_orders_per_month=120,
        default_campaign_cost_brl=1500.0,
        whatsapp_avg_contribution_per_order_brl=round(wpp_contrib, 2),
        ifood_avg_contribution_per_order_brl=round(ifood_contrib, 2),
        whatsapp_incremental_contribution_per_order_brl=round(
            incremental_per_order, 2
        ),
        sample_coupon_code="LUME-SEG10",
        sample_utm_link=(
            "https://wa.me/5512999990000?text=Quero+usar+o+cupom+LUME-SEG10"
            "&utm_source=influenciador&utm_medium=stories&utm_campaign=seg_ter_taubate"
        ),
    )

    return CampaignSection(
        weekday_capacity=weekday_capacity,
        mon_tue_to_wed_benchmark=benchmark,
        puzzle_hero_items=puzzle_items,
        recommended_campaigns=campaigns,
        roi_defaults=roi_defaults,
    )