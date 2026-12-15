from __future__ import annotations

import warnings
from datetime import date, timedelta

import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import ExponentialSmoothing

from lume_pipeline.domain.schemas import (
    ChartEvent,
    CustomerBaseSummary,
    DailySeriesPoint,
    ExecutiveInsight,
    ExecutiveSection,
    FinanceSection,
    ForecastSummary,
    GeomarketingSection,
    KpiMetric,
    KpiStatus,
    MenuSection,
    OperationsSection,
    PaymentMethodMetric,
    SeverityLevel,
    TopSellingItem,
)
from lume_pipeline.generators.orders_generator import PAYMENT_METHOD_CATALOG
from lume_pipeline.models.config import DomainConfig
from lume_pipeline.utils.formatting import (
    fmt_brl,
    fmt_brl_compact,
    fmt_int,
    fmt_lift,
    fmt_min,
    fmt_num,
    fmt_pct,
)

# Fatores sazonais ilustrativos para feriados de fim de ano na janela de projeção
HOLIDAY_FACTORS: dict[tuple[int, int], float] = {
    (12, 24): 0.45,  # Véspera de Natal (fechamento antecipado)
    (12, 25): 0.25,  # Natal (operação mínima de delivery)
}


def _pct_delta(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round(((current - previous) / abs(previous)) * 100.0, 1)


def _delta_status(delta: float | None, higher_is_better: bool) -> KpiStatus:
    if delta is None or abs(delta) < 0.005:
        return "neutral"
    is_favorable = delta > 0 if higher_is_better else delta < 0
    if is_favorable:
        return "positive"
    if abs(delta) >= 1.0:
        return "critical"
    return "warning"


def _impact_level(monthly_brl: float) -> SeverityLevel:
    if monthly_brl >= 2500.0:
        return "high"
    if monthly_brl >= 900.0:
        return "medium"
    return "low"


def _build_daily_series_with_forecast(
    orders_df: pd.DataFrame, forecast_days: int = 14
) -> tuple[list[DailySeriesPoint], ForecastSummary, list[ChartEvent]]:
    ok = orders_df[~orders_df["is_canceled"]].copy()
    ok["order_date_dt"] = pd.to_datetime(ok["order_date"])

    daily = (
        ok.groupby("order_date_dt", as_index=True)
        .agg(
            gross_revenue=("gross_revenue", "sum"),
            contribution_margin=("net_profit", "sum"),
            orders=("order_id", "count"),
        )
        .asfreq("D", fill_value=0.0)
    )

    series_points: list[DailySeriesPoint] = []
    for dt_idx, row in daily.iterrows():
        series_points.append(
            DailySeriesPoint(
                date=dt_idx.date(),
                gross_revenue=round(float(row["gross_revenue"]), 2),
                contribution_margin=round(float(row["contribution_margin"]), 2),
                orders=int(row["orders"]),
                is_forecast=False,
                lower_bound=None,
                upper_bound=None,
            )
        )

    rev_series = daily["gross_revenue"].astype(float)
    avg_margin_ratio = (
        float(daily["contribution_margin"].sum() / daily["gross_revenue"].sum())
        if daily["gross_revenue"].sum() > 0
        else 0.35
    )
    avg_ticket = (
        float(daily["gross_revenue"].sum() / daily["orders"].sum())
        if daily["orders"].sum() > 0
        else 75.0
    )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            model = ExponentialSmoothing(
                rev_series,
                trend="add",
                seasonal="add",
                seasonal_periods=7,
                initialization_method="estimated",
            )
            fit = model.fit(optimized=True)
            preds = fit.forecast(forecast_days)
            resid_std = float(np.std(fit.resid))
    except Exception:
        last_14 = rev_series.tail(14).values
        preds = pd.Series(
            [float(last_14[i % len(last_14)]) for i in range(forecast_days)]
        )
        resid_std = float(rev_series.std()) * 0.25

    last_date: date = daily.index.max().date()
    forecast_points: list[DailySeriesPoint] = []
    holiday_adjusted = False

    for step_idx, pred_val in enumerate(preds.values, start=1):
        target_date = last_date + timedelta(days=step_idx)
        factor = HOLIDAY_FACTORS.get((target_date.month, target_date.day), 1.0)
        if factor < 1.0:
            holiday_adjusted = True

        pred_rev = max(0.0, float(pred_val) * factor)
        spread = 1.645 * resid_std * np.sqrt(1.0 + 0.06 * step_idx) * factor
        lower = max(0.0, pred_rev - spread)
        upper = pred_rev + spread
        pred_contrib = pred_rev * avg_margin_ratio
        pred_orders = max(0, int(round(pred_rev / avg_ticket)))

        pt = DailySeriesPoint(
            date=target_date,
            gross_revenue=round(pred_rev, 2),
            contribution_margin=round(pred_contrib, 2),
            orders=pred_orders,
            is_forecast=True,
            lower_bound=round(lower, 2),
            upper_bound=round(upper, 2),
        )
        series_points.append(pt)
        forecast_points.append(pt)

    prev_14_rev = float(rev_series.tail(forecast_days).sum())
    proj_total = sum(p.gross_revenue for p in forecast_points)
    proj_lower = sum(p.lower_bound or 0.0 for p in forecast_points)
    proj_upper = sum(p.upper_bound or 0.0 for p in forecast_points)
    delta_proj_pct = _pct_delta(proj_total, prev_14_rev) or 0.0

    forecast_summary = ForecastSummary(
        days=forecast_days,
        start_date=forecast_points[0].date,
        end_date=forecast_points[-1].date,
        total_projected_revenue_brl=round(proj_total, 2),
        total_lower_bound_brl=round(proj_lower, 2),
        total_upper_bound_brl=round(proj_upper, 2),
        previous_period_revenue_brl=round(prev_14_rev, 2),
        delta_vs_previous_pct=delta_proj_pct,
        holiday_note=(
            "Inclui ajuste sazonal de redução operacional em 24/12 (Véspera) e 25/12 (Natal)."
            if holiday_adjusted
            else "Modelo sazonal semanal (Holt-Winters) sem feriados na janela."
        ),
    )

    # Eventos relevantes no gráfico
    events: list[ChartEvent] = []
    peak_idx = rev_series.idxmax()
    peak_date = peak_idx.date()
    peak_val = float(rev_series.loc[peak_idx])
    events.append(
        ChartEvent(
            date=peak_date,
            label=f"Maior pico ({fmt_brl_compact(peak_val)})",
            event_type="peak",
        )
    )

    all_dates = {p.date for p in series_points}
    bf_date = date(2026, 11, 27)
    if bf_date in all_dates:
        events.append(
            ChartEvent(
                date=bf_date,
                label="Black Friday",
                event_type="commercial",
            )
        )
    xmas_eve = date(2026, 12, 24)
    if xmas_eve in all_dates:
        events.append(
            ChartEvent(
                date=xmas_eve,
                label="Natal (24–25/12)",
                event_type="holiday",
            )
        )

    return series_points, forecast_summary, events


def analyze_executive(
    orders_df: pd.DataFrame,
    config: DomainConfig,
    finance: FinanceSection,
    menu: MenuSection,
    operations: OperationsSection,
    geomarketing: GeomarketingSection,
) -> ExecutiveSection:
    months = config.simulation.simulation.days / 30.0
    df = orders_df.copy()
    df["order_date_dt"] = pd.to_datetime(df["order_date"])

    ok = df[~df["is_canceled"]]
    max_dt = df["order_date_dt"].max()
    recent_start = max_dt - pd.Timedelta(days=29)
    prev_start = max_dt - pd.Timedelta(days=59)

    recent_all = df[df["order_date_dt"] >= recent_start]
    prev_all = df[
        (df["order_date_dt"] >= prev_start) & (df["order_date_dt"] < recent_start)
    ]
    recent_ok = recent_all[~recent_all["is_canceled"]]
    prev_ok = prev_all[~prev_all["is_canceled"]]

    gross_total = float(ok["gross_revenue"].sum())
    contrib_total = float(ok["net_profit"].sum())
    contrib_margin_pct = (contrib_total / gross_total * 100.0) if gross_total > 0 else 0.0
    avg_ticket = float(ok["gross_revenue"].mean()) if len(ok) > 0 else 0.0
    cancel_rate = float(df["is_canceled"].mean() * 100.0) if len(df) > 0 else 0.0
    avg_rating = float(ok["rating"].dropna().mean()) if len(ok) > 0 else 0.0

    rec_gross = float(recent_ok["gross_revenue"].sum())
    prev_gross = float(prev_ok["gross_revenue"].sum())
    rec_contrib = float(recent_ok["net_profit"].sum())
    prev_contrib = float(prev_ok["net_profit"].sum())
    rec_margin = (rec_contrib / rec_gross * 100.0) if rec_gross > 0 else 0.0
    prev_margin = (prev_contrib / prev_gross * 100.0) if prev_gross > 0 else 0.0
    rec_ticket = float(recent_ok["gross_revenue"].mean()) if len(recent_ok) > 0 else 0.0
    prev_ticket = float(prev_ok["gross_revenue"].mean()) if len(prev_ok) > 0 else 0.0
    rec_cancel = float(recent_all["is_canceled"].mean() * 100.0) if len(recent_all) > 0 else 0.0
    prev_cancel = float(prev_all["is_canceled"].mean() * 100.0) if len(prev_all) > 0 else 0.0
    rec_rating = float(recent_ok["rating"].dropna().mean()) if len(recent_ok) > 0 else 0.0
    prev_rating = float(prev_ok["rating"].dropna().mean()) if len(prev_ok) > 0 else 0.0

    gross_delta = _pct_delta(rec_gross, prev_gross)
    contrib_delta = _pct_delta(rec_contrib, prev_contrib)
    margin_delta_pp = round(rec_margin - prev_margin, 1)
    ticket_delta = _pct_delta(rec_ticket, prev_ticket)
    cancel_delta_pp = round(rec_cancel - prev_cancel, 1)
    rating_delta_pts = round(rec_rating - prev_rating, 2)

    kpis = [
        KpiMetric(
            id="gross_revenue",
            label="Faturamento Bruto (90d)",
            value=round(gross_total, 2),
            delta_value=gross_delta,
            delta_unit="pct",
            higher_is_better=True,
            unit="BRL",
            status=_delta_status(gross_delta, higher_is_better=True),
            helper_text="Receita total de pedidos concluídos nos últimos 90 dias.",
        ),
        KpiMetric(
            id="contribution_margin",
            label="Margem de Contribuição (90d)",
            value=round(contrib_total, 2),
            delta_value=contrib_delta,
            delta_unit="pct",
            higher_is_better=True,
            unit="BRL",
            status=_delta_status(contrib_delta, higher_is_better=True),
            helper_text="Após CMV, comissões, taxas, cupons, embalagem e entrega — antes de custos fixos.",
        ),
        KpiMetric(
            id="contribution_margin_pct",
            label="Margem de Contribuição (%)",
            value=round(contrib_margin_pct, 1),
            delta_value=margin_delta_pp,
            delta_unit="pp",
            higher_is_better=True,
            unit="pct",
            status=_delta_status(margin_delta_pp, higher_is_better=True),
            helper_text="Antes de folha, aluguel e energia; pressionada por taxas e cupons no iFood.",
        ),
        KpiMetric(
            id="avg_ticket",
            label="Ticket Médio",
            value=round(avg_ticket, 2),
            delta_value=ticket_delta,
            delta_unit="pct",
            higher_is_better=True,
            unit="BRL",
            status=_delta_status(ticket_delta, higher_is_better=True),
            helper_text="Média por pedido concluído considerando todos os canais.",
        ),
        KpiMetric(
            id="cancel_rate",
            label="Taxa de Cancelamento",
            value=round(cancel_rate, 1),
            delta_value=cancel_delta_pp,
            delta_unit="pp",
            higher_is_better=False,
            unit="pct",
            status="critical"
            if cancel_rate >= 5.0
            else _delta_status(cancel_delta_pp, higher_is_better=False),
            helper_text=f"Salta para {fmt_pct(operations.peak_cancel_rate_pct)} no pico de sex/sáb.",
        ),
        KpiMetric(
            id="avg_rating",
            label="Avaliação Média",
            value=round(avg_rating, 2),
            delta_value=rating_delta_pts,
            delta_unit="pts",
            higher_is_better=True,
            unit="rating",
            status=_delta_status(rating_delta_pts, higher_is_better=True),
            helper_text=(
                f"Cai para {fmt_num(operations.over_60m_avg_rating, 2)} quando o pedido passa de 60 min."
            ),
        ),
    ]

    # --- 1. FINANÇAS (VAZAMENTO COMPROVADO + HIPÓTESE DE MIGRAÇÃO) ---
    sim_p = finance.simulator
    gain_per_migrated = max(
        0.0,
        sim_p.whatsapp_avg_contribution_per_order
        - sim_p.ifood_avg_contribution_per_order,
    )
    proven_ifood_leak = sim_p.ifood_loss_orders_monthly_leak_brl
    hyp_migration_cons = sim_p.monthly_ifood_orders * 0.10 * gain_per_migrated
    hyp_migration_base = sim_p.monthly_ifood_orders * 0.25 * gain_per_migrated
    hyp_migration_opt = sim_p.monthly_ifood_orders * 0.35 * gain_per_migrated

    fin_cons = proven_ifood_leak + hyp_migration_cons
    fin_base = proven_ifood_leak + hyp_migration_base
    fin_opt = proven_ifood_leak + hyp_migration_opt

    # --- 2. GEOMARKETING (FRETE DEFICITÁRIO + EXPANSÃO EM OCEANO AZUL AJUSTADO) ---
    logistics_alerts = [
        n for n in geomarketing.neighborhoods if n.opportunity_tag == "logistics_alert"
    ]
    blue_oceans = sorted(
        [n for n in geomarketing.neighborhoods if n.opportunity_tag == "blue_ocean"],
        key=lambda n: n.blue_ocean_score,
        reverse=True,
    )
    freight_subsidy_monthly = sum(
        (n.orders / months) * max(0.0, -n.net_delivery_margin_per_order)
        for n in logistics_alerts
    )
    blue_ocean_base_gain = sum(
        (n.orders / months) * 0.40 * (n.contribution_margin / max(1, n.orders))
        for n in blue_oceans[:2]
    )
    geo_cons = freight_subsidy_monthly * 0.70 + blue_ocean_base_gain * 0.50
    geo_base = freight_subsidy_monthly + blue_ocean_base_gain
    geo_opt = freight_subsidy_monthly + blue_ocean_base_gain * 1.45

    # --- 3. OPERAÇÃO (CANCELAMENTOS DO PICO E FAIXA > 60 MIN) ---
    ops_base = operations.recoverable_monthly_contribution_brl
    ops_cons = ops_base * 0.60
    ops_opt = ops_base * 1.35

    # --- 4. CARDÁPIO / CROSS-SELL (SOMA EXATA DAS REGRAS LISTADAS) ---
    menu_base = menu.cross_sell_total_monthly_contribution_brl
    menu_cons = menu_base * 0.60
    menu_opt = menu_base * 1.30

    ifood_ch = next(c for c in finance.channels if c.channel_id == "ifood")
    wpp_ch = next(c for c in finance.channels if c.channel_id == "whatsapp_proprio")
    top_rule = menu.cross_sell_rules[0] if menu.cross_sell_rules else None
    top_bottleneck = (
        operations.bottleneck_items[0] if operations.bottleneck_items else None
    )
    top_blue = blue_oceans[0] if blue_oceans else geomarketing.neighborhoods[0]
    second_blue = blue_oceans[1] if len(blue_oceans) > 1 else top_blue
    worst_log = (
        min(logistics_alerts, key=lambda n: n.net_delivery_margin_per_order)
        if logistics_alerts
        else geomarketing.neighborhoods[-1]
    )
    soda_item = next((i for i in menu.items if i.item_id == "BEB-02"), None)
    soda_margin_txt = (
        fmt_pct(soda_item.margin_pct) if soda_item is not None else "82,7%"
    )

    insights = [
        ExecutiveInsight(
            id="insight-finance-ifood-leak",
            pillar="finance",
            urgency="high",
            impact_level=_impact_level(fin_base),
            title="Vazamento de margem e dependência do iFood",
            summary=(
                f"O iFood concentra {fmt_pct(ifood_ch.revenue_share_pct)} da receita, mas "
                f"entrega contribuição de {fmt_pct(ifood_ch.contribution_margin_pct)} (vs. "
                f"{fmt_pct(wpp_ch.contribution_margin_pct)} no WhatsApp), com "
                f"{fmt_int(ifood_ch.loss_making_orders_count)} pedidos dando prejuízo líquido."
            ),
            estimated_monthly_impact_brl=round(fin_base, 2),
            proven_monthly_impact_brl=round(proven_ifood_leak, 2),
            hypothesis_monthly_impact_brl=round(hyp_migration_base, 2),
            scenario_conservative_brl=round(fin_cons, 2),
            scenario_base_brl=round(fin_base, 2),
            scenario_optimistic_brl=round(fin_opt, 2),
            methodology=(
                f"Vazamento comprovado: {fmt_brl(proven_ifood_leak)}/mês em pedidos com "
                f"margem negativa no iFood. Hipótese base (+{fmt_brl(hyp_migration_base)}/mês): "
                f"migrar 25% de {fmt_int(sim_p.monthly_ifood_orders)} pedidos/mês para o WhatsApp, "
                f"ganhando {fmt_brl(gain_per_migrated)} por pedido (conservador: 10%; otimista: 35%)."
            ),
            recommended_action=(
                "Bloquear cupons cumulativos em Costela Defumada e Combo Casal no iFood "
                "e incentivar recompra no WhatsApp próprio com encarte QR e cupom exclusivo."
            ),
        ),
        ExecutiveInsight(
            id="insight-geo-blue-ocean-and-freight",
            pillar="geomarketing",
            urgency="medium",
            impact_level=_impact_level(geo_base),
            title=f"Expansão em {top_blue.name} e ajuste de frete em {worst_log.name}",
            summary=(
                f"{top_blue.name} lidera o Oceano Azul ajustado (penetração de "
                f"{fmt_pct(top_blue.current_penetration * 100, 0)} e entrega de "
                f"{fmt_num(top_blue.avg_delivery_min, 0)} min), enquanto {worst_log.name} "
                f"gera déficit de {fmt_brl(abs(worst_log.net_delivery_margin_per_order))}/pedido no frete."
            ),
            estimated_monthly_impact_brl=round(geo_base, 2),
            proven_monthly_impact_brl=round(freight_subsidy_monthly, 2),
            hypothesis_monthly_impact_brl=round(blue_ocean_base_gain, 2),
            scenario_conservative_brl=round(geo_cons, 2),
            scenario_base_brl=round(geo_base, 2),
            scenario_optimistic_brl=round(geo_opt, 2),
            methodology=(
                f"Subsídio comprovado de frete em zonas críticas: {fmt_brl(freight_subsidy_monthly)}/mês. "
                f"Expansão base (+{fmt_brl(blue_ocean_base_gain)}/mês): elevar em 40% o volume em "
                f"{top_blue.name} e {second_blue.name} via canal próprio (conservador: +20%; otimista: +58%)."
            ),
            recommended_action=(
                f"Priorizar mídia local e influenciador em {top_blue.name} (seg–qua), "
                f"exigir pedido mínimo em bairros de frete apertado e recalibrar a taxa para {worst_log.name}."
            ),
        ),
        ExecutiveInsight(
            id="insight-ops-peak-bottleneck",
            pillar="operations",
            urgency="high",
            impact_level=_impact_level(ops_base),
            title="Atrasos > 60 min e gargalo na chapa derrubam nota e conversão",
            summary=(
                f"Nos {fmt_int(operations.over_60m_orders)} pedidos acima de 60 min, o cancelamento "
                f"sobe para {fmt_pct(operations.over_60m_cancel_rate_pct)} e a nota despenca para "
                f"{fmt_num(operations.over_60m_avg_rating, 2)}. No pico (sex/sáb 20h–21h), o preparo "
                f"atinge {fmt_min(operations.peak_avg_prep_min)}."
            ),
            estimated_monthly_impact_brl=round(ops_base, 2),
            proven_monthly_impact_brl=round(ops_base, 2),
            hypothesis_monthly_impact_brl=0.0,
            scenario_conservative_brl=round(ops_cons, 2),
            scenario_base_brl=round(ops_base, 2),
            scenario_optimistic_brl=round(ops_opt, 2),
            methodology=(
                f"Receita perdida por cancelamento em 90d: {fmt_brl_compact(operations.total_canceled_revenue_90d_brl)} "
                f"no total, sendo {fmt_brl_compact(operations.peak_canceled_revenue_90d_brl)} no pico de sex/sáb. "
                f"Cenário base estima recuperar 55% dos cancelamentos do pico mantendo a margem de contribuição média "
                f"(conservador: 33%; otimista: 74%)."
            ),
            recommended_action=(
                f"Pré-finalizar mise en place de "
                f"{top_bottleneck.name if top_bottleneck else 'Combo Casal e Costela'} antes das "
                f"19h30 e concentrar ações promocionais de segunda a quarta."
            ),
        ),
        ExecutiveInsight(
            id="insight-menu-cross-sell-gap",
            pillar="menu",
            urgency="medium",
            impact_level=_impact_level(menu_base),
            title="Oferta ativa de adicionais no WhatsApp (Cross-Sell)",
            summary=(
                f"Na combinação de maior impacto, {top_rule.antecedent_name} → "
                f"{top_rule.consequent_name} (lift {fmt_lift(top_rule.lift)}), a adesão cai de "
                f"{fmt_pct(top_rule.overall_attachment_pct)} no geral para "
                f"{fmt_pct(top_rule.whatsapp_attachment_pct)} no WhatsApp "
                f"({fmt_brl(top_rule.incremental_monthly_revenue_brl)}/mês em receita só neste par)."
                if top_rule
                else "Baixa taxa de adicionais e bebidas de alta margem no canal próprio."
            ),
            estimated_monthly_impact_brl=round(menu_base, 2),
            proven_monthly_impact_brl=0.0,
            hypothesis_monthly_impact_brl=round(menu_base, 2),
            scenario_conservative_brl=round(menu_cons, 2),
            scenario_base_brl=round(menu_base, 2),
            scenario_optimistic_brl=round(menu_opt, 2),
            methodology=(
                f"Soma exata das {len(menu.cross_sell_rules)} regras mineradas por FP-Growth: "
                f"{fmt_brl(menu.cross_sell_total_monthly_revenue_brl)}/mês em receita adicional "
                f"ao fechar 75% do gap de adesão no WhatsApp, gerando "
                f"{fmt_brl(menu_base)}/mês em margem de contribuição."
            ),
            recommended_action=(
                f"Ativar sugestão automática no WhatsApp de Batata Cheddar & Bacon, Batata Rústica "
                f"e Soda Italiana (único item com margem acima de 80%: {soda_margin_txt})."
            ),
        ),
    ]

    monthly_baseline = contrib_total / months
    rec_base = sum(i.scenario_base_brl for i in insights)
    rec_cons = sum(i.scenario_conservative_brl for i in insights)
    rec_opt = sum(i.scenario_optimistic_brl for i in insights)
    uplift_pct = (rec_base / monthly_baseline * 100.0) if monthly_baseline > 0 else 0.0

    daily_series, forecast_summary, chart_events = _build_daily_series_with_forecast(
        orders_df, forecast_days=14
    )

    # --- BASE DE CLIENTES E RECOMPRA (90d) ---
    cust_orders = ok.groupby("customer_id")["order_id"].count()
    unique_customers = int(len(cust_orders))
    repeat_customers = int((cust_orders >= 2).sum())
    repeat_rate = (
        (repeat_customers / unique_customers) * 100.0 if unique_customers > 0 else 0.0
    )
    avg_orders_per_cust = (
        len(ok) / unique_customers if unique_customers > 0 else 0.0
    )
    first_purchase = ok.groupby("customer_id")["order_date_dt"].min()
    new_last_30d = int((first_purchase >= recent_start).sum())

    customer_summary = CustomerBaseSummary(
        unique_customers=unique_customers,
        repeat_customers=repeat_customers,
        repeat_rate_pct=round(repeat_rate, 1),
        avg_orders_per_customer=round(avg_orders_per_cust, 2),
        new_customers_last_30d=new_last_30d,
    )

    # --- MEIOS DE PAGAMENTO ---
    total_ok_orders = len(ok)
    payment_methods: list[PaymentMethodMetric] = []
    if total_ok_orders > 0 and "payment_method" in ok.columns:
        pm_grouped = ok.groupby("payment_method", as_index=False).agg(
            orders=("order_id", "count"),
            gross_revenue=("gross_revenue", "sum"),
            total_fees=("payment_fee_cost", "sum"),
        )
        for _, row in pm_grouped.iterrows():
            pm_id = str(row["payment_method"])
            meta = PAYMENT_METHOD_CATALOG.get(
                pm_id,
                {
                    "label": pm_id,
                    "short_label": pm_id,
                    "settlement_label": "Padrão",
                },
            )
            pm_orders = int(row["orders"])
            pm_rev = float(row["gross_revenue"])
            pm_fees = float(row["total_fees"])
            eff_fee = (pm_fees / pm_rev * 100.0) if pm_rev > 0 else 0.0

            payment_methods.append(
                PaymentMethodMetric(
                    method_id=pm_id,
                    label=str(meta["label"]),
                    short_label=str(meta["short_label"]),
                    orders=pm_orders,
                    order_share_pct=round((pm_orders / total_ok_orders) * 100.0, 1),
                    gross_revenue=round(pm_rev, 2),
                    revenue_share_pct=round((pm_rev / gross_total) * 100.0, 1)
                    if gross_total > 0
                    else 0.0,
                    effective_fee_pct=round(eff_fee, 2),
                    total_fees_brl=round(pm_fees, 2),
                    settlement_label=str(meta["settlement_label"]),
                )
            )
        payment_methods.sort(key=lambda x: x.gross_revenue, reverse=True)

    # --- TOP 5 MAIS VENDIDOS ---
    top_items = [
        TopSellingItem(
            item_id=item.item_id,
            name=item.name,
            category=item.category,
            units_sold=item.units_sold,
            revenue=item.revenue,
            unit_contribution_margin=item.unit_contribution_margin,
            quadrant=item.quadrant,
        )
        for item in sorted(menu.items, key=lambda m: m.units_sold, reverse=True)[:5]
    ]

    return ExecutiveSection(
        kpis=kpis,
        monthly_contribution_baseline_brl=round(monthly_baseline, 2),
        recoverable_monthly_contribution_brl=round(rec_base, 2),
        recoverable_monthly_conservative_brl=round(rec_cons, 2),
        recoverable_monthly_optimistic_brl=round(rec_opt, 2),
        recoverable_uplift_pct=round(uplift_pct, 1),
        recoverable_annual_contribution_brl=round(rec_base * 12.0, 2),
        insights=sorted(
            insights, key=lambda x: x.estimated_monthly_impact_brl, reverse=True
        ),
        daily_series=daily_series,
        forecast_summary=forecast_summary,
        chart_events=chart_events,
        customer_summary=customer_summary,
        payment_methods=payment_methods,
        top_items=top_items,
    )