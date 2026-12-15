from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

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

    dates = pd.to_datetime(orders_df["order_date"])
    metadata = DashboardMetadata(
        generated_at=datetime.now(timezone.utc),
        brand_name=config.cardapio.metadata.brand_name,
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
    )

    saved_path = export_dashboard_json(payload, output_path=output_json)
    return payload, saved_path


def main() -> None:
    payload, saved_path = run_pipeline()
    size_kb = saved_path.stat().st_size / 1024.0
    print(f"Pipeline concluído com sucesso -> {saved_path} ({size_kb:.1f} KB)")
    print(
        f"Lucro mensal recuperável estimado: "
        f"R$ {payload.executive.recoverable_monthly_profit_brl:,.2f}"
    )
    print(
        f"Regras de cross-sell mineradas: {len(payload.menu.cross_sell_rules)} | "
        f"Série diária + forecast: {len(payload.executive.daily_series)} dias"
    )
    for idx, insight in enumerate(payload.executive.insights, start=1):
        print(
            f"  {idx}. [{insight.pillar}] {insight.title} "
            f"(+R$ {insight.estimated_monthly_impact_brl:,.2f}/mês)"
        )


if __name__ == "__main__":
    main()