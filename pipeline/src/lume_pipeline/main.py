from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from lume_pipeline.analytics.campaign import analyze_campaign
from lume_pipeline.analytics.executive import analyze_executive
from lume_pipeline.analytics.finance import analyze_finance
from lume_pipeline.analytics.geomarketing import analyze_geomarketing
from lume_pipeline.analytics.menu import analyze_menu
from lume_pipeline.analytics.operations import analyze_operations
from lume_pipeline.domain.schemas import DashboardMetadata, DashboardPayload
from lume_pipeline.exporters.json_exporter import export_dashboard_json
from lume_pipeline.generators.orders_generator import (
    export_raw_csvs,
    generate_synthetic_datasets,
)
from lume_pipeline.models.config import load_domain_config
from lume_pipeline.utils.formatting import fmt_brl, fmt_brl_compact, fmt_pct
from lume_pipeline.analytics.temporal import analyze_temporal


def run_pipeline(
    config_dir: Path | None = None,
    output_json: Path | None = None,
) -> tuple[DashboardPayload, Path]:
    config = load_domain_config(config_dir=config_dir)

    orders_df, items_df = generate_synthetic_datasets(config)
    export_raw_csvs(orders_df, items_df)

    finance = analyze_finance(orders_df, config)
    menu = analyze_menu(orders_df, items_df, config)
    operations = analyze_operations(orders_df, items_df, config)
    geomarketing = analyze_geomarketing(orders_df, config)
    executive = analyze_executive(
        orders_df=orders_df,
        config=config,
        finance=finance,
        menu=menu,
        operations=operations,
        geomarketing=geomarketing,
    )
    campaign = analyze_campaign(
        orders_df=orders_df,
        config=config,
        finance=finance,
        menu=menu,
        operations=operations,
        geomarketing=geomarketing,
    )

    temporal = analyze_temporal(
        orders_df=orders_df,
        executive=executive,
        finance=finance,
        menu=menu,
        operations=operations,
        geomarketing=geomarketing,
        campaign=campaign,
    )

    dates = pd.to_datetime(orders_df["order_date"])
    metadata = DashboardMetadata(
        generated_at=datetime.now(timezone.utc),
        brand_name=config.cardapio.metadata.brand_name,
        is_simulated=True,
        city=config.bairros.store_location.city,
        state=config.bairros.store_location.state,
        period_start=dates.min().date(),
        period_end=dates.max().date(),
        days=config.simulation.simulation.days,
        total_orders=len(orders_df),
        currency=config.cardapio.metadata.currency,
    )

    payload = DashboardPayload(
        metadata=metadata,
        executive=executive,
        finance=finance,
        menu=menu,
        operations=operations,
        geomarketing=geomarketing,
        campaign=campaign,
        temporal=temporal,
    )

    saved_path = export_dashboard_json(payload, output_path=output_json)
    return payload, saved_path


def main() -> None:
    payload, saved_path = run_pipeline()
    ex = payload.executive
    size_kb = saved_path.stat().st_size / 1024.0
    print(f"Pipeline concluído -> {saved_path} ({size_kb:.1f} KB)")
    print(
        f"Contribuição recuperável (base): {fmt_brl(ex.recoverable_monthly_contribution_brl)}/mês "
        f"(faixa {fmt_brl_compact(ex.recoverable_monthly_conservative_brl)} – "
        f"{fmt_brl_compact(ex.recoverable_monthly_optimistic_brl)}) | "
        f"+{fmt_pct(ex.recoverable_uplift_pct)} sobre margem mensal"
    )
    print(
        f"Projeção 14d ({ex.forecast_summary.start_date} a {ex.forecast_summary.end_date}): "
        f"{fmt_brl_compact(ex.forecast_summary.total_projected_revenue_brl)} "
        f"({ex.forecast_summary.delta_vs_previous_pct:+.1f}% vs. 14d ant.)"
    )
    for idx, ins in enumerate(ex.insights, start=1):
        print(
            f"  {idx}. [{ins.pillar} | urgência={ins.urgency}, impacto={ins.impact_level}] "
            f"{ins.title} -> {fmt_brl(ins.estimated_monthly_impact_brl)}/mês"
        )


if __name__ == "__main__":
    main()