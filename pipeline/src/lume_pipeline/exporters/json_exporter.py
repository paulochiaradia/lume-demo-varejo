from __future__ import annotations

from pathlib import Path

from lume_pipeline.domain.schemas import DashboardPayload


def resolve_default_dashboard_json_path() -> Path:
    # pipeline/src/lume_pipeline/exporters/json_exporter.py -> repo_root/web/public/data/dashboard.json
    repo_root = Path(__file__).resolve().parents[4]
    return repo_root / "web" / "public" / "data" / "dashboard.json"


def export_dashboard_json(
    payload: DashboardPayload,
    output_path: Path | None = None,
) -> Path:
    target = output_path or resolve_default_dashboard_json_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        payload.model_dump_json(indent=2),
        encoding="utf-8",
    )
    return target