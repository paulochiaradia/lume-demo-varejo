from __future__ import annotations

import warnings
from datetime import date, timedelta

import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import ExponentialSmoothing

from lume_pipeline.domain.schemas import (
    DailySeriesPoint,
    ExecutiveInsight,
    ExecutiveSection,
    FinanceSection,
    GeomarketingSection,
    KpiMetric,
    MenuSection,
    OperationsSection,
)
from lume_pipeline.models.config import DomainConfig


def _pct_delta(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round(((current - previous) / abs(previous)) * 100.0, 1)


def _build_daily_series_with_forecast(
    orders_df: pd.DataFrame, forecast_days: int = 14
) -> list[DailySeriesPoint]:
    ok = orders_df[~orders_df["is_canceled"]].copy()
    ok["order_date_dt"] = pd.to_datetime(ok["order_date"])

    daily = (
        ok.groupby("order_date_dt", as_index=True)
        .agg(
            gross_revenue=("gross_revenue", "sum"),
            net_profit=("net_profit", "sum"),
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
                net_profit=round(float(row["net_profit"]), 2),
                orders=int(row["orders"]),
                is_forecast=False,
                lower_bound=None,
                upper_bound=None,
            )
        )

    rev_series = daily["gross_revenue"].astype(float)
    avg_margin_ratio = (
        float(daily["net_profit"].sum() / daily["gross_revenue"].sum())
        if daily["gross_revenue"].sum() > 0
        else 0.30
    )
    avg_ticket = (
        float(daily["gross_revenue"].sum() / daily["orders"].sum())
        if daily["orders"].sum() > 0
        else 55.0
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
        # Fallback determinístico por média do dia da semana
        last_14 = rev_series.tail(14).values
        preds = pd.Series(
            [float(last_14[i % len(last_14)]) for i in range(forecast_days)]
        )
        resid_std = float(rev_series.std()) * 0.25

    last_date: date = daily.index.max().date()
    for step_idx, pred_val in enumerate(preds.values, start=1):
        pred_rev = max(0.0, float(pred_val))
        spread = 1.645 * resid_std * np.sqrt(1.0 + 0.06 * step_idx)
        lower = max(0.0, pred_rev - spread)
        upper = pred_rev + spread
        pred_profit = pred_rev * avg_margin_ratio
        pred_orders = max(0, int(round(pred_rev / avg_ticket)))

        series_points.append(
            DailySeriesPoint(
                date=last_date + timedelta(days=step_idx),
                gross_revenue=round(pred_rev, 2),
                net_profit=round(pred_profit, 2),
                orders=pred_orders,
                is_forecast=True,
                lower_bound=round(lower, 2),
                upper_bound=round(upper, 2),
            )
        )

    return series_points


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
    net_total = float(ok["net_profit"].sum())
    net_margin = (net_total / gross_total * 100.0) if gross_total > 0 else 0.0
    avg_ticket = float(ok["gross_revenue"].mean()) if len(ok) > 0 else 0.0
    cancel_rate = float(df["is_canceled"].mean() * 100.0) if len(df) > 0 else 0.0
    avg_rating = float(ok["rating"].dropna().mean()) if len(ok) > 0 else 0.0

    rec_gross = float(recent_ok["gross_revenue"].sum())
    prev_gross = float(prev_ok["gross_revenue"].sum())
    rec_net = float(recent_ok["net_profit"].sum())
    prev_net = float(prev_ok["net_profit"].sum())
    rec_margin = (rec_net / rec_gross * 100.0) if rec_gross > 0 else 0.0
    prev_margin = (prev_net / prev_gross * 100.0) if prev_gross > 0 else 0.0
    rec_ticket = float(recent_ok["gross_revenue"].mean()) if len(recent_ok) > 0 else 0.0
    prev_ticket = float(prev_ok["gross_revenue"].mean()) if len(prev_ok) > 0 else 0.0
    rec_cancel = float(recent_all["is_canceled"].mean() * 100.0) if len(recent_all) > 0 else 0.0
    prev_cancel = float(prev_all["is_canceled"].mean() * 100.0) if len(prev_all) > 0 else 0.0
    rec_rating = float(recent_ok["rating"].dropna().mean()) if len(recent_ok) > 0 else 0.0
    prev_rating = float(prev_ok["rating"].dropna().mean()) if len(prev_ok) > 0 else 0.0

    kpis = [
        KpiMetric(
            id="gross_revenue",
            label="Faturamento Bruto (90d)",
            value=round(gross_total, 2),
            delta_pct=_pct_delta(rec_gross, prev_gross),
            unit="BRL",
            status="positive",
            helper_text="Receita total de pedidos concluídos nos últimos 90 dias.",
        ),
        KpiMetric(
            id="net_profit",
            label="Lucro Operacional (90d)",
            value=round(net_total, 2),
            delta_pct=_pct_delta(rec_net, prev_net),
            unit="BRL",
            status="positive" if net_margin >= 30.0 else "warning",
            helper_text="Após CMV, comissões, taxas, cupons, embalagem e entrega.",
        ),
        KpiMetric(
            id="net_margin",
            label="Margem Operacional",
            value=round(net_margin, 1),
            delta_pct=round(rec_margin - prev_margin, 1),
            unit="pct",
            status="warning" if net_margin < 35.0 else "positive",
            helper_text="Pressionada pelas taxas e cupons acumulados no iFood.",
        ),
        KpiMetric(
            id="avg_ticket",
            label="Ticket Médio",
            value=round(avg_ticket, 2),
            delta_pct=_pct_delta(rec_ticket, prev_ticket),
            unit="BRL",
            status="neutral",
            helper_text="Média por pedido concluído considerando todos os canais.",
        ),
        KpiMetric(
            id="cancel_rate",
            label="Taxa de Cancelamento",
            value=round(cancel_rate, 1),
            delta_pct=round(rec_cancel - prev_cancel, 1),
            unit="pct",
            status="critical" if cancel_rate >= 5.0 else "warning",
            helper_text=f"Salta para {operations.peak_cancel_rate_pct:.1f}% no pico de sex/sáb.",
        ),
        KpiMetric(
            id="avg_rating",
            label="Avaliação Média",
            value=round(avg_rating, 2),
            delta_pct=round(rec_rating - prev_rating, 2),
            unit="rating",
            status="positive" if avg_rating >= 4.6 else "warning",
            helper_text="Cai quando o tempo total ultrapassa 45 minutos.",
        ),
    ]

    # --- IMPACTO FINANCEIRO POR PILAR (MENSAL) ---
    sim_p = finance.simulator
    profit_gain_per_migrated = max(
        0.0, sim_p.whatsapp_avg_profit_per_order - sim_p.ifood_avg_profit_per_order
    )
    finance_monthly_impact = (
        sim_p.monthly_ifood_orders
        * (sim_p.default_migration_pct / 100.0)
        * profit_gain_per_migrated
        + sim_p.ifood_loss_orders_monthly_leak_brl
    )

    menu_monthly_impact = sum(
        r.incremental_monthly_revenue_brl * 0.65 for r in menu.cross_sell_rules[:4]
    )

    avg_margin_ratio = (net_total / gross_total) if gross_total > 0 else 0.30
    # Reduzir metade dos cancelamentos excedentes do pico
    ops_monthly_impact = (
        (operations.peak_lost_revenue_brl / months) * 0.55 * avg_margin_ratio
    )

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
    blue_ocean_monthly_gain = sum(
        (n.orders / months) * 0.45 * (n.net_profit / max(1, n.orders))
        for n in blue_oceans[:2]
    )
    geo_monthly_impact = freight_subsidy_monthly + blue_ocean_monthly_gain

    ifood_ch = next(c for c in finance.channels if c.channel_id == "ifood")
    wpp_ch = next(c for c in finance.channels if c.channel_id == "whatsapp_proprio")
    top_rule = menu.cross_sell_rules[0] if menu.cross_sell_rules else None
    top_bottleneck = (
        operations.bottleneck_items[0] if operations.bottleneck_items else None
    )
    top_blue = blue_oceans[0] if blue_oceans else geomarketing.neighborhoods[0]
    worst_log = (
        min(logistics_alerts, key=lambda n: n.net_delivery_margin_per_order)
        if logistics_alerts
        else geomarketing.neighborhoods[-1]
    )

    insights = [
        ExecutiveInsight(
            id="insight-finance-ifood-leak",
            pillar="finance",
            severity="high",
            title="Vazamento de margem e pedidos negativos no iFood",
            summary=(
                f"O iFood concentra {ifood_ch.revenue_share_pct:.1f}% da receita, mas "
                f"entrega margem de {ifood_ch.net_margin_pct:.1f}% (vs. "
                f"{wpp_ch.net_margin_pct:.1f}% no canal próprio), com "
                f"{ifood_ch.loss_making_orders_count} pedidos dando prejuízo líquido."
            ),
            estimated_monthly_impact_brl=round(max(0.0, finance_monthly_impact), 2),
            recommended_action=(
                "Bloquear cupons cumulativos em Costela Defumada e Combo Casal no iFood "
                "e migrar 25% da base recorrente para o cardápio próprio com encarte QR."
            ),
        ),
        ExecutiveInsight(
            id="insight-ops-peak-bottleneck",
            pillar="operations",
            severity="high",
            title="Gargalo na chapa de sexta e sábado derruba conversão",
            summary=(
                f"Entre 20h e 22h de sexta/sábado o preparo sobe para "
                f"{operations.peak_avg_prep_min:.1f} min e os cancelamentos chegam a "
                f"{operations.peak_cancel_rate_pct:.1f}% (3x a taxa fora de pico)."
            ),
            estimated_monthly_impact_brl=round(max(0.0, ops_monthly_impact), 2),
            recommended_action=(
                f"Pré-finalizar mise en place de "
                f"{top_bottleneck.name if top_bottleneck else 'itens lentos'} antes das "
                f"19h30 ou limitar pedidos complexos no horário de pico."
            ),
        ),
        ExecutiveInsight(
            id="insight-geo-blue-ocean-and-freight",
            pillar="geomarketing",
            severity="medium",
            title=f"Oceano Azul em {top_blue.name} e subsídio em {worst_log.name}",
            summary=(
                f"{top_blue.name} tem entrega rápida ({top_blue.avg_delivery_min:.0f} min) "
                f"e alto potencial com baixa penetração, enquanto {worst_log.name} "
                f"consome R$ {abs(worst_log.net_delivery_margin_per_order):.2f}/pedido em frete."
            ),
            estimated_monthly_impact_brl=round(max(0.0, geo_monthly_impact), 2),
            recommended_action=(
                f"Direcionar anúncios locais e influenciadores para {top_blue.name}/Gurilândia "
                f"e recalibrar frete e pedido mínimo para {worst_log.name}."
            ),
        ),
        ExecutiveInsight(
            id="insight-menu-cross-sell-gap",
            pillar="menu",
            severity="medium",
            title="Dinheiro deixado na mesa em adicionais no WhatsApp",
            summary=(
                f"Na regra {top_rule.antecedent_name} -> {top_rule.consequent_name} "
                f"(lift {top_rule.lift:.2f}x), a conversão cai de "
                f"{top_rule.overall_attachment_pct:.1f}% no geral para "
                f"{top_rule.whatsapp_attachment_pct:.1f}% no WhatsApp."
                if top_rule
                else "Baixa taxa de adicionais e bebidas de alta margem no canal próprio."
            ),
            estimated_monthly_impact_brl=round(max(0.0, menu_monthly_impact), 2),
            recommended_action=(
                "Ativar sugestão automática de batatas e Soda Italiana (margem > 80%) "
                "no fluxo de fechamento do WhatsApp."
            ),
        ),
    ]

    recoverable_total = sum(i.estimated_monthly_impact_brl for i in insights)
    daily_series = _build_daily_series_with_forecast(orders_df, forecast_days=14)

    return ExecutiveSection(
        kpis=kpis,
        recoverable_monthly_profit_brl=round(recoverable_total, 2),
        insights=sorted(
            insights, key=lambda x: x.estimated_monthly_impact_brl, reverse=True
        ),
        daily_series=daily_series,
    )