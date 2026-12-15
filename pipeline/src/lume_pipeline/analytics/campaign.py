from __future__ import annotations

from datetime import date, timedelta

import pandas as pd

from lume_pipeline.domain.schemas import (
    ActionStatus,
    CalendarSlot,
    CalendarWeek,
    CampaignPlanItem,
    CampaignRoiDefaults,
    CampaignRoleAssignment,
    CampaignSection,
    CapacityCeiling,
    FinanceSection,
    GeomarketingSection,
    MenuSection,
    MonTueBenchmark,
    OperationsSection,
    PuzzleHeroItem,
    SocialActionMetric,
    SocialAttributionSummary,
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

DEFAULT_COUPON_DISCOUNT_PCT = 10.0
SAFE_PREP_THRESHOLD_MIN = 15.0


def _nth_weekday_after(base: date, offset_days: int, target_weekday: int) -> date:
    d = base + timedelta(days=offset_days)
    diff = (target_weekday - d.weekday()) % 7
    return d + timedelta(days=diff)


def _compute_capacity_ceiling(
    operations: OperationsSection, days: int
) -> CapacityCeiling:
    weeks = max(1.0, days / 7.0)

    # Teto horário seguro: maior ritmo de pedidos/hora já operado com preparo <= 15 min
    safe_cells = [
        c
        for c in operations.heatmap
        if c.orders > 0 and c.avg_prep_min <= SAFE_PREP_THRESHOLD_MIN
    ]
    safe_hourly_limit = (
        max(c.orders / weeks for c in safe_cells) if safe_cells else 12.0
    )

    # Janelas elegíveis de segunda a quarta com preparo <= 15 min
    mon_wed_safe = [
        c
        for c in operations.heatmap
        if c.weekday in {0, 1, 2}
        and c.orders > 0
        and c.avg_prep_min <= SAFE_PREP_THRESHOLD_MIN
    ]

    if mon_wed_safe:
        eligible_hours = sorted({c.hour for c in mon_wed_safe})
        headrooms = [max(0.0, safe_hourly_limit - (c.orders / weeks)) for c in mon_wed_safe]
        avg_extra_per_hour = sum(headrooms) / len(headrooms)
        weekly_extra = sum(headrooms)
        per_night_extra = weekly_extra / 3.0
        start_h, end_h = eligible_hours[0], eligible_hours[-1] + 1
        hours_label = f"Seg a Qua • {start_h}h às {end_h}h"
    else:
        avg_extra_per_hour = 4.0
        per_night_extra = 16.0
        weekly_extra = 48.0
        hours_label = "Seg a Qua • 18h às 22h"

    max_hour = max(1, int(round(avg_extra_per_hour)))
    max_night = max(max_hour, int(round(per_night_extra)))
    max_week = max(max_night * 3, int(round(weekly_extra)))

    return CapacityCeiling(
        safe_prep_threshold_min=SAFE_PREP_THRESHOLD_MIN,
        safe_hourly_orders_limit=round(safe_hourly_limit, 1),
        eligible_hours_label=hours_label,
        max_extra_orders_per_hour=max_hour,
        max_extra_orders_per_night=max_night,
        max_extra_orders_per_week=max_week,
        coupon_validity_rule=(
            f"Cupons válidos exclusivamente em {hours_label} "
            f"(faixas com preparo médio ≤ {fmt_num(SAFE_PREP_THRESHOLD_MIN, 0)} min)."
        ),
    )


def analyze_campaign(
    orders_df: pd.DataFrame,
    config: DomainConfig,
    finance: FinanceSection,
    menu: MenuSection,
    operations: OperationsSection,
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
    daily_ok = ok.groupby(["order_date", "weekday"], as_index=False).agg(
        gross_revenue=("gross_revenue", "sum"),
        orders=("order_id", "count"),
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

    capacity_ceiling = _compute_capacity_ceiling(
        operations=operations, days=config.simulation.simulation.days
    )

    # --- ITENS QUEBRA-CABEÇA ---
    angle_by_cat = {
        "Burgers": "Reel de bastidores na chapa com oferta exclusiva no WhatsApp (seg–qua).",
        "Bebidas": "Close visual refrescante como adicional de alta margem.",
        "Sobremesas": "Stories de sobremesa compartilhável para elevar o ticket no meio da semana.",
        "Acompanhamentos": "Vídeo curto de crocância como combo de entrada no canal próprio.",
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

    # --- PARÂMETROS REAIS DE CANAL E BAIRROS ---
    wpp_ch = next(
        (c for c in finance.channels if c.channel_id == "whatsapp_proprio"), None
    )
    wpp_ticket = wpp_ch.avg_ticket if wpp_ch and wpp_ch.avg_ticket > 0 else 72.0
    wpp_contrib = finance.simulator.whatsapp_avg_contribution_per_order
    ifood_contrib = finance.simulator.ifood_avg_contribution_per_order
    incremental_per_order = max(0.0, wpp_contrib - ifood_contrib)
    coupon_discount_unit = wpp_ticket * (DEFAULT_COUPON_DISCOUNT_PCT / 100.0)
    wpp_contrib_after_coupon = wpp_contrib - coupon_discount_unit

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

    # --- EXEMPLO ILUSTRATIVO DE HISTÓRICO (4 AÇÕES SIMULADAS COM CUPOM DE 10%) ---
    start_dt = config.simulation.simulation.start_date
    raw_actions: list[dict] = [
        {
            "id": "act-terca-esplanada",
            "date": _nth_weekday_after(start_dt, 20, 1),
            "weekday_label": "Terça",
            "title": "Terça do Chicken Crispy",
            "format_label": "Reel + Stories (Influenciador)",
            "neighborhood": top_blue_1.name,
            "promoted_items": [chicken_name, soda_name],
            "coupon_code": "TERCACRISPY",
            "spend_brl": 420.0,
            "impressions": 14800,
            "clicks": 560,
            "whatsapp_chats": 124,
            "tracked_orders": 47,
            "new_customers": 33,
            "repeat_30d_customers": 13,
            "takeaway": (
                f"Indício positivo (1 ação): rodou em dia ocioso no bairro líder do mapa "
                f"({top_blue_1.name}), mantendo preparo curto e boa conversão no WhatsApp."
            ),
        },
        {
            "id": "act-segunda-wpp-core",
            "date": _nth_weekday_after(start_dt, 40, 0),
            "weekday_label": "Segunda",
            "title": "Segunda no WhatsApp Próprio",
            "format_label": "Stories + Cupom WhatsApp",
            "neighborhood": f"{top_core.name} e Centro",
            "promoted_items": ["Brava Duplo Bacon", soda_name],
            "coupon_code": "SEGWPP10",
            "spend_brl": 300.0,
            "impressions": 11200,
            "clicks": 410,
            "whatsapp_chats": 96,
            "tracked_orders": 36,
            "new_customers": 19,
            "repeat_30d_customers": 9,
            "takeaway": (
                f"Indício de melhor eficiência: região próxima com entrega rápida e boa "
                f"recompra em 30 dias após o primeiro pedido no canal próprio."
            ),
        },
        {
            "id": "act-quarta-sobremesa",
            "date": _nth_weekday_after(start_dt, 56, 2),
            "weekday_label": "Quarta",
            "title": "Quarta Doce & Crocante",
            "format_label": "Tráfego Pago Local (Meta)",
            "neighborhood": top_blue_2.name,
            "promoted_items": [onion_name, brownie_name],
            "coupon_code": "QUADOCE",
            "spend_brl": 480.0,
            "impressions": 18500,
            "clicks": 520,
            "whatsapp_chats": 82,
            "tracked_orders": 29,
            "new_customers": 21,
            "repeat_30d_customers": 7,
            "takeaway": (
                f"Indício intermediário: retorno positivo após cupom de 10%; exigir pedido "
                f"mínimo em {top_blue_2.name} ajuda a proteger a sobra do frete."
            ),
        },
        {
            "id": "act-sexta-pico-teste",
            "date": _nth_weekday_after(start_dt, 65, 4),
            "weekday_label": "Sexta",
            "title": "Teste Impulsionado na Sexta",
            "format_label": "Anúncio no Pico (20h)",
            "neighborhood": "Taubaté (raio 5 km)",
            "promoted_items": ["Combo Casal Brava"],
            "coupon_code": "SEXTAFEIRA",
            "spend_brl": 550.0,
            "impressions": 21400,
            "clicks": 440,
            "whatsapp_chats": 48,
            "tracked_orders": 14,
            "new_customers": 9,
            "repeat_30d_customers": 1,
            "takeaway": "",  # preenchido dinamicamente abaixo comparando com a média
        },
    ]

    tot_spend_raw = sum(float(r["spend_brl"]) for r in raw_actions)
    tot_clicks_raw = sum(int(r["clicks"]) for r in raw_actions)
    tot_orders_raw = sum(int(r["tracked_orders"]) for r in raw_actions)
    avg_cpc_all = tot_spend_raw / tot_clicks_raw if tot_clicks_raw > 0 else 0.0
    avg_conv_all = (
        (tot_orders_raw / tot_clicks_raw) * 100.0 if tot_clicks_raw > 0 else 0.0
    )

    past_actions: list[SocialActionMetric] = []
    for raw in raw_actions:
        spend = float(raw["spend_brl"])
        clicks = int(raw["clicks"])
        chats = int(raw["whatsapp_chats"])
        orders_n = int(raw["tracked_orders"])
        new_cust = int(raw["new_customers"])
        rep_cust = int(raw["repeat_30d_customers"])

        cpc = spend / clicks if clicks > 0 else 0.0
        cpo = spend / orders_n if orders_n > 0 else 0.0
        conv_pct = (orders_n / clicks * 100.0) if clicks > 0 else 0.0
        cac = spend / new_cust if new_cust > 0 else 0.0
        rep_rate = (rep_cust / new_cust * 100.0) if new_cust > 0 else 0.0

        rev_gen = orders_n * wpp_ticket
        gross_contrib = orders_n * wpp_contrib
        coupon_disc_total = rev_gen * (DEFAULT_COUPON_DISCOUNT_PCT / 100.0)
        contrib_after_coupon = gross_contrib - coupon_disc_total
        net_profit = contrib_after_coupon - spend
        roi_mult = (contrib_after_coupon / spend) if spend > 0 else 0.0

        if roi_mult >= 3.0:
            status: ActionStatus = "winner"
        elif roi_mult >= 1.0:
            status = "solid"
        else:
            status = "needs_adjustment"

        takeaway = str(raw["takeaway"])
        if raw["id"] == "act-sexta-pico-teste":
            cpc_diff_pct = (
                ((cpc - avg_cpc_all) / avg_cpc_all) * 100.0 if avg_cpc_all > 0 else 0.0
            )
            takeaway = (
                f"Indício (1 ação): CPC {fmt_brl(cpc)} (+{fmt_num(cpc_diff_pct, 0)}% vs. média) "
                f"e conversão de {fmt_pct(conv_pct)} (média {fmt_pct(avg_conv_all)}): "
                f"cozinha no pico, {orders_n} pedidos em {clicks} cliques."
            )

        past_actions.append(
            SocialActionMetric(
                id=str(raw["id"]),
                date=raw["date"],
                weekday_label=str(raw["weekday_label"]),
                title=str(raw["title"]),
                format_label=str(raw["format_label"]),
                neighborhood=str(raw["neighborhood"]),
                promoted_items=list(raw["promoted_items"]),
                coupon_code=str(raw["coupon_code"]),
                coupon_discount_pct=DEFAULT_COUPON_DISCOUNT_PCT,
                spend_brl=round(spend, 2),
                impressions=int(raw["impressions"]),
                clicks=clicks,
                whatsapp_chats=chats,
                cpc_brl=round(cpc, 2),
                tracked_orders=orders_n,
                cost_per_order_brl=round(cpo, 2),
                conversion_rate_pct=round(conv_pct, 1),
                new_customers=new_cust,
                cost_per_new_customer_brl=round(cac, 2),
                repeat_30d_customers=rep_cust,
                repeat_30d_rate_pct=round(rep_rate, 1),
                revenue_generated_brl=round(rev_gen, 2),
                gross_contribution_before_coupon_brl=round(gross_contrib, 2),
                coupon_discount_total_brl=round(coupon_disc_total, 2),
                contribution_generated_brl=round(contrib_after_coupon, 2),
                net_profit_brl=round(net_profit, 2),
                roi_multiple=round(roi_mult, 2),
                status=status,
                takeaway=takeaway,
            )
        )

    tot_spend = sum(a.spend_brl for a in past_actions)
    tot_impressions = sum(a.impressions for a in past_actions)
    tot_clicks = sum(a.clicks for a in past_actions)
    tot_chats = sum(a.whatsapp_chats for a in past_actions)
    tot_orders = sum(a.tracked_orders for a in past_actions)
    tot_new_cust = sum(a.new_customers for a in past_actions)
    tot_rep_cust = sum(a.repeat_30d_customers for a in past_actions)
    tot_rev = sum(a.revenue_generated_brl for a in past_actions)
    tot_disc = sum(a.coupon_discount_total_brl for a in past_actions)
    tot_contrib = sum(a.contribution_generated_brl for a in past_actions)
    tot_net = tot_contrib - tot_spend

    attribution_summary = SocialAttributionSummary(
        total_actions=len(past_actions),
        total_spend_brl=round(tot_spend, 2),
        total_impressions=tot_impressions,
        total_clicks=tot_clicks,
        total_whatsapp_chats=tot_chats,
        avg_cpc_brl=round(tot_spend / tot_clicks, 2) if tot_clicks > 0 else 0.0,
        total_tracked_orders=tot_orders,
        avg_conversion_rate_pct=round((tot_orders / tot_clicks) * 100.0, 1)
        if tot_clicks > 0
        else 0.0,
        total_new_customers=tot_new_cust,
        avg_cost_per_new_customer_brl=round(tot_spend / tot_new_cust, 2)
        if tot_new_cust > 0
        else 0.0,
        avg_repeat_30d_rate_pct=round((tot_rep_cust / tot_new_cust) * 100.0, 1)
        if tot_new_cust > 0
        else 0.0,
        total_revenue_brl=round(tot_rev, 2),
        total_coupon_discount_brl=round(tot_disc, 2),
        total_contribution_brl=round(tot_contrib, 2),
        total_net_profit_brl=round(tot_net, 2),
        blended_roi_multiple=round(tot_contrib / tot_spend, 2)
        if tot_spend > 0
        else 0.0,
    )

    # --- 3 CAMPANHAS PRONTAS (TODAS ESTRITAMENTE SEG–QUA) ---
    campaigns = [
        CampaignPlanItem(
            id="camp-seg-ter-esplanada",
            title="Segunda & Terça no Canal Próprio",
            target_days="Seg e Ter",
            valid_window=capacity_ceiling.eligible_hours_label,
            format_label="Reel de bastidores + Stories com link",
            target_neighborhood=f"{top_blue_1.name} e entorno",
            hero_items=[chicken_name, soda_name],
            coupon_code="LUME-SEG10",
            utm_campaign="parceiro_seg_ter_esplanada",
            target_channel="WhatsApp Próprio",
            target_monthly_orders=70,
            estimated_monthly_contribution_brl=round(
                max(0.0, 70 * wpp_contrib_after_coupon), 2
            ),
            owners=[
                CampaignRoleAssignment(
                    owner="Influenciador",
                    responsibility="Gravar reel na chapa e subir stories às 17h30",
                ),
                CampaignRoleAssignment(
                    owner="Restaurante",
                    responsibility="Responder WhatsApp em até 2 min e validar cupom",
                ),
                CampaignRoleAssignment(
                    owner="Lume",
                    responsibility="Fechar funil, margem após cupom e recompra em 30d",
                ),
            ],
            rationale=(
                f"Foca nos dias mais vazios e no bairro líder do mapa ({top_blue_1.name}, "
                f"entrega de {fmt_num(top_blue_1.avg_delivery_min, 0)} min), já descontando "
                f"cupom de {fmt_pct(DEFAULT_COUPON_DISCOUNT_PCT, 0)}."
            ),
        ),
        CampaignPlanItem(
            id="camp-qua-combo-puzzle",
            title="Quarta Combo Margem Alta",
            target_days="Quarta-feira",
            valid_window=capacity_ceiling.eligible_hours_label,
            format_label="Stories degustação + Tráfego local",
            target_neighborhood=f"{top_blue_2.name} (mín. R$ 55)",
            hero_items=[onion_name, brownie_name],
            coupon_code="LUME-QUA10",
            utm_campaign="parceiro_qua_combo_margem",
            target_channel="WhatsApp Próprio",
            target_monthly_orders=50,
            estimated_monthly_contribution_brl=round(
                max(0.0, 50 * wpp_contrib_after_coupon), 2
            ),
            owners=[
                CampaignRoleAssignment(
                    owner="Influenciador",
                    responsibility="Sequência de stories destacando crocância e sobremesa",
                ),
                CampaignRoleAssignment(
                    owner="Restaurante",
                    responsibility="Aplicar pedido mínimo R$ 55 e oferta de adicional",
                ),
                CampaignRoleAssignment(
                    owner="Lume",
                    responsibility="Monitorar saldo de frete e ticket médio do bairro",
                ),
            ],
            rationale=(
                f"Gira itens de alta margem unitária com pedido mínimo para proteger o frete "
                f"em {top_blue_2.name} sem encostar no pico de sexta e sábado."
            ),
        ),
        CampaignPlanItem(
            id="camp-migracao-vip-core",
            title="Resgate VIP — Do iFood ao WhatsApp",
            target_days="Seg a Qua",
            valid_window=capacity_ceiling.eligible_hours_label,
            format_label="Stories + Encarte QR na sacola",
            target_neighborhood=f"{top_core.name} e Centro",
            hero_items=[soda_name, "Brava Duplo Bacon"],
            coupon_code="LUME-VIP10",
            utm_campaign="parceiro_vip_whatsapp_core",
            target_channel="WhatsApp Próprio",
            target_monthly_orders=80,
            estimated_monthly_contribution_brl=round(
                max(0.0, 80 * (incremental_per_order - coupon_discount_unit)), 2
            ),
            owners=[
                CampaignRoleAssignment(
                    owner="Restaurante",
                    responsibility="Enviar encarte QR nos pedidos do iFood e ativar cupom",
                ),
                CampaignRoleAssignment(
                    owner="Influenciador",
                    responsibility="Reforçar vantagem de pedir direto no WhatsApp (seg–qua)",
                ),
                CampaignRoleAssignment(
                    owner="Lume",
                    responsibility="Medir migração de clientes e recompra sem cupom",
                ),
            ],
            rationale=(
                f"Na base próxima ({top_core.name}/Centro), o cupom de 10% paga a primeira "
                f"migração e os pedidos seguintes preservam +{fmt_brl(incremental_per_order)} "
                f"em margem de contribuição."
            ),
        ),
    ]

    # --- CALENDÁRIO COMPACTO DE 4 SEMANAS (SEG–QUA) ---
    calendar_weeks = [
        CalendarWeek(
            week_number=1,
            theme="Aquecimento e primeiro teste no canal próprio",
            slots=[
                CalendarSlot(
                    weekday_label="Seg",
                    campaign_short_title="Resgate VIP Core",
                    format_short="Encarte QR",
                    coupon_code="LUME-VIP10",
                    owner="Restaurante",
                ),
                CalendarSlot(
                    weekday_label="Ter",
                    campaign_short_title="Chicken Crispy",
                    format_short="Reel + Stories",
                    coupon_code="LUME-SEG10",
                    owner="Influenciador",
                ),
                CalendarSlot(
                    weekday_label="Qua",
                    campaign_short_title="Combo Margem Alta",
                    format_short="Stories + Boost",
                    coupon_code="LUME-QUA10",
                    owner="Influenciador",
                ),
            ],
        ),
        CalendarWeek(
            week_number=2,
            theme="Otimização por bairro e checagem do funil",
            slots=[
                CalendarSlot(
                    weekday_label="Seg",
                    campaign_short_title="Segunda WhatsApp",
                    format_short="Stories link",
                    coupon_code="LUME-SEG10",
                    owner="Influenciador",
                ),
                CalendarSlot(
                    weekday_label="Ter",
                    campaign_short_title="Revisão CPC/Chat",
                    format_short="Painel Lume",
                    coupon_code="LUME-SEG10",
                    owner="Lume",
                ),
                CalendarSlot(
                    weekday_label="Qua",
                    campaign_short_title="Quarta Sobremesa",
                    format_short="Stories",
                    coupon_code="LUME-QUA10",
                    owner="Influenciador",
                ),
            ],
        ),
        CalendarWeek(
            week_number=3,
            theme="Escala controlada dentro do teto da cozinha",
            slots=[
                CalendarSlot(
                    weekday_label="Seg",
                    campaign_short_title="Resgate VIP Core",
                    format_short="Lista WhatsApp",
                    coupon_code="LUME-VIP10",
                    owner="Restaurante",
                ),
                CalendarSlot(
                    weekday_label="Ter",
                    campaign_short_title="Esplanada Foco",
                    format_short="Reel bastidor",
                    coupon_code="LUME-SEG10",
                    owner="Influenciador",
                ),
                CalendarSlot(
                    weekday_label="Qua",
                    campaign_short_title="Combo + Soda",
                    format_short="Tráfego local",
                    coupon_code="LUME-QUA10",
                    owner="Influenciador",
                ),
            ],
        ),
        CalendarWeek(
            week_number=4,
            theme="Recompra sem cupom e fechamento mensal",
            slots=[
                CalendarSlot(
                    weekday_label="Seg",
                    campaign_short_title="Recompra 30 dias",
                    format_short="Msg WhatsApp",
                    coupon_code="LUME-VIP10",
                    owner="Restaurante",
                ),
                CalendarSlot(
                    weekday_label="Ter",
                    campaign_short_title="Última chamada",
                    format_short="Stories",
                    coupon_code="LUME-SEG10",
                    owner="Influenciador",
                ),
                CalendarSlot(
                    weekday_label="Qua",
                    campaign_short_title="Fechamento ROI",
                    format_short="Relatório PDF",
                    coupon_code="LUME-QUA10",
                    owner="Lume",
                ),
            ],
        ),
    ]

    roi_defaults = CampaignRoiDefaults(
        default_extra_orders_per_month=120,
        default_campaign_cost_brl=1200.0,
        default_coupon_discount_pct=DEFAULT_COUPON_DISCOUNT_PCT,
        default_commission_per_order_brl=3.0,
        default_organic_share_pct=15.0,
        default_migrated_share_pct=25.0,
        whatsapp_avg_ticket_brl=round(wpp_ticket, 2),
        whatsapp_avg_contribution_per_order_brl=round(wpp_contrib, 2),
        ifood_avg_contribution_per_order_brl=round(ifood_contrib, 2),
        whatsapp_incremental_contribution_per_order_brl=round(
            incremental_per_order, 2
        ),
        sample_coupon_code="LUME-SEG10",
        sample_utm_link=(
            "https://wa.me/5512999990000?text=Quero+usar+o+cupom+LUME-SEG10"
            "&utm_source=instagram&utm_medium=stories&utm_campaign=seg_qua_taubate"
        ),
    )

    return CampaignSection(
        weekday_capacity=weekday_capacity,
        mon_tue_to_wed_benchmark=benchmark,
        capacity_ceiling=capacity_ceiling,
        puzzle_hero_items=puzzle_items,
        recommended_campaigns=campaigns,
        calendar_weeks=calendar_weeks,
        roi_defaults=roi_defaults,
        attribution_summary=attribution_summary,
        past_actions=past_actions,
    )