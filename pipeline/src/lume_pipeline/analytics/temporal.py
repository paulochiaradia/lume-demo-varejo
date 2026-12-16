from __future__ import annotations

from datetime import date

import pandas as pd

from lume_pipeline.domain.schemas import (
    CampaignSection,
    ExecutiveSection,
    FinanceSection,
    GeomarketingSection,
    MenuSection,
    OperationsSection,
    PeriodComparisonDelta,
    PriorityAttackItem,
    TemporalAnalyticsSection,
    TemporalPeriodBucket,
    WeekdayGroupMetric,
)
from lume_pipeline.utils.formatting import fmt_brl, fmt_min, fmt_num, fmt_pct


def _build_bucket(
    period_id: str,
    label: str,
    start_dt: date,
    end_dt: date,
    sub_all: pd.DataFrame,
) -> TemporalPeriodBucket:
    sub_ok = sub_all[~sub_all["is_canceled"]]
    completed = int(len(sub_ok))
    canceled = int(sub_all["is_canceled"].sum())
    total_n = len(sub_all)

    gross = float(sub_ok["gross_revenue"].sum()) if completed > 0 else 0.0
    contrib = float(sub_ok["net_profit"].sum()) if completed > 0 else 0.0
    margin_pct = (contrib / gross * 100.0) if gross > 0 else 0.0
    ticket = (gross / completed) if completed > 0 else 0.0
    cancel_pct = (canceled / total_n * 100.0) if total_n > 0 else 0.0
    prep_min = (
        float(sub_all["prep_time_min"].mean()) if total_n > 0 else 0.0
    )
    ratings = sub_ok["rating"].dropna()
    rating = float(ratings.mean()) if len(ratings) > 0 else 0.0

    return TemporalPeriodBucket(
        period_id=period_id,
        label=label,
        start_date=start_dt,
        end_date=end_dt,
        completed_orders=completed,
        canceled_orders=canceled,
        cancel_rate_pct=round(cancel_pct, 1),
        gross_revenue_brl=round(gross, 2),
        contribution_margin_brl=round(contrib, 2),
        contribution_margin_pct=round(margin_pct, 1),
        avg_ticket_brl=round(ticket, 2),
        avg_prep_min=round(prep_min, 1),
        avg_rating=round(rating, 2),
    )


def _fmt_signed_pct(curr: float, prev: float) -> str:
    if prev == 0:
        return "—"
    pct = ((curr - prev) / abs(prev)) * 100.0
    sign = "+" if pct > 0 else ""
    return f"{sign}{fmt_num(pct, 1)}%"


def _fmt_signed_pp(curr: float, prev: float) -> str:
    diff = curr - prev
    sign = "+" if diff > 0 else ""
    return f"{sign}{fmt_num(diff, 1)} p.p."


def analyze_temporal(
    orders_df: pd.DataFrame,
    executive: ExecutiveSection,
    finance: FinanceSection,
    menu: MenuSection,
    operations: OperationsSection,
    geomarketing: GeomarketingSection,
    campaign: CampaignSection,
) -> TemporalAnalyticsSection:
    df = orders_df.copy()
    df["order_date_dt"] = pd.to_datetime(df["order_date"])

    # --- 1. SÉRIE MENSAL (BLOCOS DE 30 DIAS) ---
    min_dt = df["order_date_dt"].min()
    max_dt = df["order_date_dt"].max()
    total_days = max(1, (max_dt - min_dt).days + 1)

    monthly_series: list[TemporalPeriodBucket] = []
    num_chunks = max(1, (total_days + 29) // 30)
    for idx in range(num_chunks):
        c_start = min_dt + pd.Timedelta(days=idx * 30)
        c_end = min(max_dt, min_dt + pd.Timedelta(days=(idx + 1) * 30 - 1))
        chunk_df = df[
            (df["order_date_dt"] >= c_start) & (df["order_date_dt"] <= c_end)
        ]
        if len(chunk_df) == 0:
            continue
        monthly_series.append(
            _build_bucket(
                period_id=f"bloco-{idx + 1}",
                label=f"Bloco {idx + 1} ({c_start.strftime('%d/%m')}–{c_end.strftime('%d/%m')})",
                start_dt=c_start.date(),
                end_dt=c_end.date(),
                sub_all=chunk_df,
            )
        )

    # --- 2. ÚLTIMOS 30 DIAS VS. 30 DIAS ANTERIORES ---
    recent_start = max_dt - pd.Timedelta(days=29)
    prev_start = max_dt - pd.Timedelta(days=59)
    prev_end = recent_start - pd.Timedelta(days=1)

    recent_df = df[df["order_date_dt"] >= recent_start]
    prev_df = df[
        (df["order_date_dt"] >= prev_start) & (df["order_date_dt"] <= prev_end)
    ]

    recent_30d = _build_bucket(
        period_id="recent_30d",
        label="Últimos 30 dias",
        start_dt=recent_start.date(),
        end_dt=max_dt.date(),
        sub_all=recent_df,
    )
    previous_30d = _build_bucket(
        period_id="previous_30d",
        label="30 dias anteriores",
        start_dt=prev_start.date(),
        end_dt=prev_end.date(),
        sub_all=prev_df,
    )

    recent_vs_previous = [
        PeriodComparisonDelta(
            metric_label="Faturamento bruto",
            recent_value=recent_30d.gross_revenue_brl,
            previous_value=previous_30d.gross_revenue_brl,
            delta_label=_fmt_signed_pct(
                recent_30d.gross_revenue_brl, previous_30d.gross_revenue_brl
            ),
            favorable=recent_30d.gross_revenue_brl >= previous_30d.gross_revenue_brl,
        ),
        PeriodComparisonDelta(
            metric_label="Margem de contribuição",
            recent_value=recent_30d.contribution_margin_brl,
            previous_value=previous_30d.contribution_margin_brl,
            delta_label=_fmt_signed_pct(
                recent_30d.contribution_margin_brl,
                previous_30d.contribution_margin_brl,
            ),
            favorable=recent_30d.contribution_margin_brl
            >= previous_30d.contribution_margin_brl,
        ),
        PeriodComparisonDelta(
            metric_label="Pedidos concluídos",
            recent_value=float(recent_30d.completed_orders),
            previous_value=float(previous_30d.completed_orders),
            delta_label=_fmt_signed_pct(
                float(recent_30d.completed_orders),
                float(previous_30d.completed_orders),
            ),
            favorable=recent_30d.completed_orders >= previous_30d.completed_orders,
        ),
        PeriodComparisonDelta(
            metric_label="Ticket médio",
            recent_value=recent_30d.avg_ticket_brl,
            previous_value=previous_30d.avg_ticket_brl,
            delta_label=_fmt_signed_pct(
                recent_30d.avg_ticket_brl, previous_30d.avg_ticket_brl
            ),
            favorable=recent_30d.avg_ticket_brl >= previous_30d.avg_ticket_brl,
        ),
        PeriodComparisonDelta(
            metric_label="Taxa de cancelamento",
            recent_value=recent_30d.cancel_rate_pct,
            previous_value=previous_30d.cancel_rate_pct,
            delta_label=_fmt_signed_pp(
                recent_30d.cancel_rate_pct, previous_30d.cancel_rate_pct
            ),
            favorable=recent_30d.cancel_rate_pct <= previous_30d.cancel_rate_pct,
        ),
        PeriodComparisonDelta(
            metric_label="Preparo médio",
            recent_value=recent_30d.avg_prep_min,
            previous_value=previous_30d.avg_prep_min,
            delta_label=_fmt_signed_pct(
                recent_30d.avg_prep_min, previous_30d.avg_prep_min
            ),
            favorable=recent_30d.avg_prep_min <= previous_30d.avg_prep_min,
        ),
    ]

    # --- 3. PERFIL DE DIAS DA SEMANA (SEG–QUA | QUI | SEX–DOM) ---
    ok = df[~df["is_canceled"]]
    daily_ok = ok.groupby(["order_date", "weekday"], as_index=False).agg(
        gross_revenue=("gross_revenue", "sum"),
        orders=("order_id", "count"),
    )

    groups_def: list[tuple[str, str, set[int]]] = [
        ("mon_wed", "Seg a Qua (folga / campanha)", {0, 1, 2}),
        ("thu", "Quinta (transição)", {3}),
        ("fri_sun", "Sex a Dom (pico / fim de semana)", {4, 5, 6}),
    ]
    weekday_groups: list[WeekdayGroupMetric] = []
    for gid, glabel, wd_set in groups_def:
        g_days = daily_ok[daily_ok["weekday"].isin(wd_set)]
        g_all = df[df["weekday"].isin(wd_set)]
        weekday_groups.append(
            WeekdayGroupMetric(
                group_id=gid,  # type: ignore[arg-type]
                label=glabel,
                avg_daily_revenue_brl=round(
                    float(g_days["gross_revenue"].mean()) if len(g_days) > 0 else 0.0,
                    2,
                ),
                avg_daily_orders=round(
                    float(g_days["orders"].mean()) if len(g_days) > 0 else 0.0, 1
                ),
                avg_prep_min=round(
                    float(g_all["prep_time_min"].mean()) if len(g_all) > 0 else 0.0,
                    1,
                ),
                cancel_rate_pct=round(
                    float(g_all["is_canceled"].mean() * 100.0)
                    if len(g_all) > 0
                    else 0.0,
                    1,
                ),
            )
        )

    # --- 4. ONDE ATACAR PRIMEIRO (PRIORIZAÇÃO CONSOLIDADA) ---
    sim_p = finance.simulator
    gain_per_migrated = max(
        0.0,
        sim_p.whatsapp_avg_contribution_per_order
        - sim_p.ifood_avg_contribution_per_order,
    )
    mig_hypothesis_25 = sim_p.monthly_ifood_orders * 0.25 * gain_per_migrated

    logistics_alerts = [
        n
        for n in geomarketing.neighborhoods
        if n.opportunity_tag == "logistics_alert"
    ]
    freight_loss_monthly = sum(
        (n.orders / max(1.0, total_days / 30.0))
        * max(0.0, -n.net_delivery_margin_per_order)
        for n in logistics_alerts
    )

    top_bottleneck = (
        operations.bottleneck_items[0] if operations.bottleneck_items else None
    )
    top_rule = menu.cross_sell_rules[0] if menu.cross_sell_rules else None

    raw_priorities: list[PriorityAttackItem] = [
        PriorityAttackItem(
            rank=1,
            id="prio-peak-delays",
            pillar="operations",
            category_type="Estancar perdas",
            title="Reduzir gargalos no pico (sex/sáb) e pedidos acima de 60 min",
            proven_monthly_brl=round(
                operations.recoverable_monthly_contribution_brl, 2
            ),
            hypothesis_monthly_brl=0.0,
            total_monthly_impact_brl=round(
                operations.recoverable_monthly_contribution_brl, 2
            ),
            headline_fact=(
                f"Cancelamento no pico chega a {fmt_pct(operations.peak_cancel_rate_pct)} "
                f"e acima de 60 min vai a {fmt_pct(operations.over_60m_cancel_rate_pct)} "
                f"(nota {fmt_num(operations.over_60m_avg_rating, 2)})."
            ),
            action_steps=[
                f"Antecipar mise en place de {top_bottleneck.name if top_bottleneck else 'itens críticos'} antes das 19h30.",
                "Evitar impulsionar anúncios de aquisição nas janelas de pico da cozinha.",
            ],
        ),
        PriorityAttackItem(
            rank=2,
            id="prio-channel-and-freight",
            pillar="finance",
            category_type="Estancar perdas",
            title="Travar cupons no prejuízo no iFood e corrigir frete deficitário",
            proven_monthly_brl=round(
                sim_p.ifood_loss_orders_monthly_leak_brl + freight_loss_monthly, 2
            ),
            hypothesis_monthly_brl=round(mig_hypothesis_25, 2),
            total_monthly_impact_brl=round(
                sim_p.ifood_loss_orders_monthly_leak_brl
                + freight_loss_monthly
                + mig_hypothesis_25,
                2,
            ),
            headline_fact=(
                f"Vazamento de {fmt_brl(sim_p.ifood_loss_orders_monthly_leak_brl)}/mês "
                f"em pedidos negativos no iFood e {fmt_brl(freight_loss_monthly)}/mês "
                f"de subsídio de frete em zonas críticas."
            ),
            action_steps=[
                "Bloquear cupons cumulativos em itens com margem negativa no iFood.",
                "Exigir pedido mínimo ou reajustar taxa em bairros com saldo de frete negativo.",
                f"Migrar clientes recorrentes para o WhatsApp (+{fmt_brl(gain_per_migrated)}/pedido).",
            ],
        ),
        PriorityAttackItem(
            rank=3,
            id="prio-mon-wed-capacity",
            pillar="campaign",
            category_type="Crescer com margem",
            title="Ativar dias ociosos (Seg–Qua) dentro do teto seguro da cozinha",
            proven_monthly_brl=0.0,
            hypothesis_monthly_brl=round(
                campaign.mon_tue_to_wed_benchmark.extra_monthly_contribution_brl,
                2,
            ),
            total_monthly_impact_brl=round(
                campaign.mon_tue_to_wed_benchmark.extra_monthly_contribution_brl,
                2,
            ),
            headline_fact=(
                f"Teto seguro de +{campaign.capacity_ceiling.max_extra_orders_per_hour} "
                f"pedidos/hora ({campaign.capacity_ceiling.eligible_hours_label}) "
                f"com preparo ≤ {fmt_num(campaign.capacity_ceiling.safe_prep_threshold_min, 0)} min."
            ),
            action_steps=[
                "Rodar campanhas de parceiros e bairro líder apenas de segunda a quarta.",
                "Restringir validade do cupom às faixas horárias sem fila na chapa.",
            ],
        ),
        PriorityAttackItem(
            rank=4,
            id="prio-whatsapp-cross-sell",
            pillar="menu",
            category_type="Crescer com margem",
            title="Puxar adicionais de alta margem no fechamento do WhatsApp",
            proven_monthly_brl=0.0,
            hypothesis_monthly_brl=round(
                menu.cross_sell_total_monthly_contribution_brl, 2
            ),
            total_monthly_impact_brl=round(
                menu.cross_sell_total_monthly_contribution_brl, 2
            ),
            headline_fact=(
                f"Par líder {top_rule.antecedent_name} → {top_rule.consequent_name} "
                f"tem {fmt_pct(top_rule.whatsapp_attachment_pct)} de adesão no WhatsApp "
                f"contra {fmt_pct(top_rule.overall_attachment_pct)} no geral."
                if top_rule
                else "Adesão de adicionais abaixo da média no WhatsApp."
            ),
            action_steps=[
                "Oferecer batatas e bebidas de alta margem antes de confirmar o pedido.",
                "Medir impacto líquido já descontando eventuais cupons promocionais.",
            ],
        ),
    ]

    raw_priorities.sort(
        key=lambda p: (
            0 if p.category_type == "Estancar perdas" else 1,
            -p.total_monthly_impact_brl,
        )
    )
    attack_priorities = [
        p.model_copy(update={"rank": i}) for i, p in enumerate(raw_priorities, start=1)
    ]

    _ = executive  # reservado para evoluções futuras sem quebrar assinatura

    return TemporalAnalyticsSection(
        monthly_series=monthly_series,
        recent_30d=recent_30d,
        previous_30d=previous_30d,
        recent_vs_previous=recent_vs_previous,
        weekday_groups=weekday_groups,
        attack_priorities=attack_priorities,
    )