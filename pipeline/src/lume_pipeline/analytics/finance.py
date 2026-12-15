from __future__ import annotations

import pandas as pd

from lume_pipeline.domain.schemas import (
    ChannelPerformance,
    FinanceSection,
    MigrationSimulatorParams,
    WaterfallStep,
)
from lume_pipeline.models.config import DomainConfig


def analyze_finance(orders_df: pd.DataFrame, config: DomainConfig) -> FinanceSection:
    ok = orders_df[~orders_df["is_canceled"]].copy()
    months = config.simulation.simulation.days / 30.0

    gross_total = float(ok["gross_revenue"].sum())
    discounts_coupons = float((ok["promo_discount"] + ok["coupon_cost"]).sum())
    channel_fees = float((ok["commission_cost"] + ok["payment_fee_cost"]).sum())
    net_revenue = gross_total - discounts_coupons - channel_fees
    cmv_total = float(ok["cmv_total"].sum())
    logistics_pkg = float((ok["courier_cost"] + ok["packaging_cost"]).sum())
    contribution_total = float(ok["net_profit"].sum())

    def pct(val: float) -> float:
        return round((val / gross_total) * 100.0, 2) if gross_total > 0 else 0.0

    dre_waterfall = [
        WaterfallStep(
            id="gross_revenue",
            label="Faturamento Bruto",
            value=round(gross_total, 2),
            pct_of_gross=100.0,
            step_type="revenue",
        ),
        WaterfallStep(
            id="discounts_coupons",
            label="Cupons e Promoções",
            value=round(-discounts_coupons, 2),
            pct_of_gross=pct(-discounts_coupons),
            step_type="deduction",
        ),
        WaterfallStep(
            id="channel_fees",
            label="Comissões e Taxas",
            value=round(-channel_fees, 2),
            pct_of_gross=pct(-channel_fees),
            step_type="deduction",
        ),
        WaterfallStep(
            id="net_revenue",
            label="Receita Líquida",
            value=round(net_revenue, 2),
            pct_of_gross=pct(net_revenue),
            step_type="subtotal",
        ),
        WaterfallStep(
            id="cmv",
            label="CMV (Insumos)",
            value=round(-cmv_total, 2),
            pct_of_gross=pct(-cmv_total),
            step_type="deduction",
        ),
        WaterfallStep(
            id="logistics_packaging",
            label="Entrega e Embalagem",
            value=round(-logistics_pkg, 2),
            pct_of_gross=pct(-logistics_pkg),
            step_type="deduction",
        ),
        WaterfallStep(
            id="contribution_margin",
            label="Margem de Contribuição",
            value=round(contribution_total, 2),
            pct_of_gross=pct(contribution_total),
            step_type="profit",
        ),
    ]

    total_orders = len(ok)
    channels_perf: list[ChannelPerformance] = []

    for channel_id, ch_cfg in config.simulation.channels.items():
        ch_df = ok[ok["channel_id"] == channel_id]
        ch_orders = len(ch_df)
        ch_gross = float(ch_df["gross_revenue"].sum())
        ch_contrib = float(ch_df["net_profit"].sum())
        loss_df = ch_df[ch_df["net_profit"] < 0]
        loss_count = len(loss_df)

        channels_perf.append(
            ChannelPerformance(
                channel_id=channel_id,
                label=ch_cfg.label,
                orders=ch_orders,
                order_share_pct=round((ch_orders / total_orders) * 100.0, 1)
                if total_orders > 0
                else 0.0,
                gross_revenue=round(ch_gross, 2),
                revenue_share_pct=round((ch_gross / gross_total) * 100.0, 1)
                if gross_total > 0
                else 0.0,
                avg_ticket=round(ch_gross / ch_orders, 2) if ch_orders > 0 else 0.0,
                cmv_total=round(float(ch_df["cmv_total"].sum()), 2),
                commission_total=round(float(ch_df["commission_cost"].sum()), 2),
                payment_fees_total=round(float(ch_df["payment_fee_cost"].sum()), 2),
                coupon_cost_total=round(
                    float((ch_df["promo_discount"] + ch_df["coupon_cost"]).sum()), 2
                ),
                delivery_subsidy_total=round(
                    float(ch_df["delivery_subsidy"].sum()), 2
                ),
                packaging_total=round(float(ch_df["packaging_cost"].sum()), 2),
                contribution_margin=round(ch_contrib, 2),
                contribution_margin_pct=round((ch_contrib / ch_gross) * 100.0, 1)
                if ch_gross > 0
                else 0.0,
                contribution_per_order=round(ch_contrib / ch_orders, 2)
                if ch_orders > 0
                else 0.0,
                loss_making_orders_count=loss_count,
                loss_making_orders_pct=round((loss_count / ch_orders) * 100.0, 1)
                if ch_orders > 0
                else 0.0,
            )
        )

    ifood_df = ok[ok["channel_id"] == "ifood"]
    wpp_df = ok[ok["channel_id"] == "whatsapp_proprio"]
    ifood_loss_total = float(
        abs(ifood_df[ifood_df["net_profit"] < 0]["net_profit"].sum())
    )

    simulator = MigrationSimulatorParams(
        monthly_ifood_orders=round(len(ifood_df) / months, 1),
        ifood_avg_contribution_per_order=round(float(ifood_df["net_profit"].mean()), 2)
        if len(ifood_df) > 0
        else 0.0,
        whatsapp_avg_contribution_per_order=round(float(wpp_df["net_profit"].mean()), 2)
        if len(wpp_df) > 0
        else 0.0,
        ifood_loss_orders_monthly_leak_brl=round(ifood_loss_total / months, 2),
        default_migration_pct=25.0,
    )

    # Premissa ilustrativa de custos fixos (~22% da receita mensal: folha, aluguel, energia)
    monthly_gross = gross_total / months
    monthly_contrib = contribution_total / months
    default_fixed_costs = round((monthly_gross * 0.22) / 500.0) * 500.0

    return FinanceSection(
        monthly_gross_revenue_brl=round(monthly_gross, 2),
        monthly_contribution_margin_brl=round(monthly_contrib, 2),
        default_fixed_costs_monthly_brl=float(default_fixed_costs),
        dre_waterfall=dre_waterfall,
        channels=channels_perf,
        simulator=simulator,
    )