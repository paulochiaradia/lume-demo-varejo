from __future__ import annotations

import numpy as np
import pandas as pd

from lume_pipeline.domain.schemas import (
    BottleneckItem,
    DelayImpactBucket,
    HeatmapCell,
    OperationsSection,
)
from lume_pipeline.models.config import DomainConfig

WEEKDAY_LABELS = {
    0: "Seg",
    1: "Ter",
    2: "Qua",
    3: "Qui",
    4: "Sex",
    5: "Sáb",
    6: "Dom",
}


def analyze_operations(
    orders_df: pd.DataFrame, items_df: pd.DataFrame, config: DomainConfig
) -> OperationsSection:
    months = config.simulation.simulation.days / 30.0
    peak_cfg = config.simulation.anomalies.peak_kitchen_bottleneck
    hours = sorted(config.simulation.seasonality.hourly_weights.keys())
    items_map = config.items_by_id()

    ok = orders_df[~orders_df["is_canceled"]]
    avg_contrib_ratio = (
        float(ok["net_profit"].sum() / ok["gross_revenue"].sum())
        if ok["gross_revenue"].sum() > 0
        else 0.35
    )

    is_peak_mask = orders_df["weekday"].isin(peak_cfg.weekdays) & orders_df[
        "hour"
    ].isin(peak_cfg.hours)
    peak_df = orders_df[is_peak_mask]
    offpeak_df = orders_df[~is_peak_mask]

    avg_prep = float(orders_df["prep_time_min"].mean())
    p90_prep = float(np.percentile(orders_df["prep_time_min"], 90))
    peak_avg_prep = float(peak_df["prep_time_min"].mean()) if len(peak_df) > 0 else 0.0
    peak_cancel = float(peak_df["is_canceled"].mean() * 100.0) if len(peak_df) > 0 else 0.0
    offpeak_cancel = (
        float(offpeak_df["is_canceled"].mean() * 100.0) if len(offpeak_df) > 0 else 0.0
    )

    rated_all = orders_df["rating"].dropna()
    avg_rating = float(rated_all.mean()) if len(rated_all) > 0 else 0.0

    total_canceled_rev_90d = float(
        orders_df.loc[orders_df["is_canceled"], "gross_revenue"].sum()
    )
    peak_canceled_rev_90d = float(
        peak_df.loc[peak_df["is_canceled"], "gross_revenue"].sum()
    )

    over_60_df = orders_df[orders_df["total_time_min"] > 60.0]
    over_60_orders = len(over_60_df)
    over_60_cancel = (
        float(over_60_df["is_canceled"].mean() * 100.0) if over_60_orders > 0 else 0.0
    )
    over_60_ratings = over_60_df["rating"].dropna()
    over_60_rating = float(over_60_ratings.mean()) if len(over_60_ratings) > 0 else 0.0
    over_60_canceled_rev = float(
        over_60_df.loc[over_60_df["is_canceled"], "gross_revenue"].sum()
    )

    # Estimativa base: recuperar 55% dos cancelamentos do pico preservando a margem de contribuição média
    recoverable_monthly_contrib = (
        (peak_canceled_rev_90d / months) * 0.55 * avg_contrib_ratio
    )

    # --- HEATMAP DIA x HORA ---
    heatmap: list[HeatmapCell] = []
    for wd in range(7):
        for hr in hours:
            cell = orders_df[(orders_df["weekday"] == wd) & (orders_df["hour"] == hr)]
            n = len(cell)
            if n == 0:
                heatmap.append(
                    HeatmapCell(
                        weekday=wd,
                        weekday_label=WEEKDAY_LABELS[wd],
                        hour=hr,
                        orders=0,
                        avg_prep_min=0.0,
                        avg_delivery_min=0.0,
                        cancel_rate_pct=0.0,
                        avg_rating=0.0,
                        is_bottleneck=False,
                    )
                )
                continue

            c_prep = float(cell["prep_time_min"].mean())
            delivery_only = cell[cell["delivery_time_min"] > 0]
            c_deliv = (
                float(delivery_only["delivery_time_min"].mean())
                if len(delivery_only) > 0
                else 0.0
            )
            c_cancel = float(cell["is_canceled"].mean() * 100.0)
            c_ratings = cell["rating"].dropna()
            c_rating = float(c_ratings.mean()) if len(c_ratings) > 0 else 0.0

            heatmap.append(
                HeatmapCell(
                    weekday=wd,
                    weekday_label=WEEKDAY_LABELS[wd],
                    hour=hr,
                    orders=n,
                    avg_prep_min=round(c_prep, 1),
                    avg_delivery_min=round(c_deliv, 1),
                    cancel_rate_pct=round(c_cancel, 1),
                    avg_rating=round(c_rating, 2),
                    is_bottleneck=bool(c_prep >= 20.0 or c_cancel >= 10.0),
                )
            )

    # --- IMPACTO DO TEMPO TOTAL NO CANCELAMENTO E NOTA ---
    buckets_def = [
        ("Até 30 min", 0.0, 30.0),
        ("31 a 45 min", 30.0, 45.0),
        ("46 a 60 min", 45.0, 60.0),
        ("Acima de 60 min", 60.0, float("inf")),
    ]
    delay_impact: list[DelayImpactBucket] = []
    for label, low, high in buckets_def:
        if low == 0.0:
            sub = orders_df[orders_df["total_time_min"] <= high]
        else:
            sub = orders_df[
                (orders_df["total_time_min"] > low)
                & (orders_df["total_time_min"] <= high)
            ]
        n = len(sub)
        sub_ratings = sub["rating"].dropna()
        delay_impact.append(
            DelayImpactBucket(
                bucket_label=label,
                orders=n,
                cancel_rate_pct=round(float(sub["is_canceled"].mean() * 100.0), 1)
                if n > 0
                else 0.0,
                avg_rating=round(float(sub_ratings.mean()), 2)
                if len(sub_ratings) > 0
                else 0.0,
                lost_revenue_brl=round(
                    max(0.0, float(sub.loc[sub["is_canceled"], "gross_revenue"].sum())),
                    2,
                ),
            )
        )

    # --- ITENS GARGALO NO PICO ---
    delayed_peak_ids = set(
        peak_df.loc[peak_df["prep_time_min"] >= 22.0, "order_id"]
    )
    peak_order_ids = set(peak_df["order_id"])

    peak_items = items_df[items_df["order_id"].isin(peak_order_ids)]
    delayed_items = items_df[items_df["order_id"].isin(delayed_peak_ids)]

    peak_counts = peak_items.groupby("item_id")["order_id"].nunique().to_dict()
    delayed_counts = delayed_items.groupby("item_id")["order_id"].nunique().to_dict()
    total_delayed_peak = max(1, len(delayed_peak_ids))

    bottlenecks: list[BottleneckItem] = []
    for item_id, delayed_n in delayed_counts.items():
        item_cfg = items_map[item_id]
        if item_cfg.prep_time_min < 8:
            continue
        bottlenecks.append(
            BottleneckItem(
                item_id=item_id,
                name=item_cfg.name,
                prep_time_min=float(item_cfg.prep_time_min),
                peak_orders=int(peak_counts.get(item_id, 0)),
                share_of_delayed_orders_pct=round(
                    (int(delayed_n) / total_delayed_peak) * 100.0, 1
                ),
            )
        )

    bottlenecks.sort(
        key=lambda b: (b.share_of_delayed_orders_pct, b.prep_time_min), reverse=True
    )

    return OperationsSection(
        avg_prep_min=round(avg_prep, 1),
        p90_prep_min=round(p90_prep, 1),
        peak_avg_prep_min=round(peak_avg_prep, 1),
        peak_cancel_rate_pct=round(peak_cancel, 1),
        offpeak_cancel_rate_pct=round(offpeak_cancel, 1),
        avg_rating=round(avg_rating, 2),
        total_canceled_revenue_90d_brl=round(max(0.0, total_canceled_rev_90d), 2),
        peak_canceled_revenue_90d_brl=round(max(0.0, peak_canceled_rev_90d), 2),
        over_60m_orders=over_60_orders,
        over_60m_cancel_rate_pct=round(over_60_cancel, 1),
        over_60m_avg_rating=round(over_60_rating, 2),
        over_60m_canceled_revenue_90d_brl=round(max(0.0, over_60_canceled_rev), 2),
        recoverable_monthly_contribution_brl=round(
            max(0.0, recoverable_monthly_contrib), 2
        ),
        heatmap=heatmap,
        delay_impact=delay_impact,
        bottleneck_items=bottlenecks[:5],
    )