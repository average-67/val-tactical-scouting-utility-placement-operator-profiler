import os
from dataclasses import dataclass
from pathlib import Path

RATE = 300  # requests per client a minute
# backend/src/val_scout/core/settings.py: backend/ is three folders up, whatever the cwd; on Vercel
# (project root backend/) the same file sits at /var/task/src/val_scout/core/settings.py
BACKEND = Path(__file__).resolve().parents[3]
REPO = BACKEND.parent
# the aggregate-only app database written by export: under backend/, the Vercel project root. Not
# under .cache: the Vercel CLI may skip a .cache folder outright, and no ignore rule brings a child
# back
APP_DB = BACKEND / "data/app.duckdb"
CONTRACT = REPO / "contract/openapi.json"
BUILD_DB = REPO / ".cache/build.duckdb"


@dataclass(frozen=True, slots=True)
class Settings:
    # data_dir is relative to the working directory (the repo root under `uv run`), not to this
    # file: an installed package sits elsewhere, so a source-tree depth points at the wrong folder
    data_dir: Path
    build_db: Path
    app_db: Path
    demo_dir: Path | None  # the demo the API serves at /; never on Vercel (a deploy is API only)
    password: str | None  # the demo's shared password (HTTP Basic, any user name)
    cors_origins: tuple[str, ...]  # empty: local pages only
    rate_limit: int

    # the only reader of the environment
    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        demo = REPO / "demo"
        origins = env.get("VAL_SCOUT_CORS_ORIGINS") or ""
        return cls(
            data_dir=Path(env.get("STL_DATA_DIR") or "../stl-hackathon-2026-grid-starter"),
            build_db=BUILD_DB,
            app_db=Path(env.get("VAL_SCOUT_APP_DB") or APP_DB),
            demo_dir=demo if demo.is_dir() and not env.get("VERCEL") else None,
            password=env.get("VAL_SCOUT_PASSWORD") or None,
            cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
            rate_limit=int(env.get("VAL_SCOUT_RATE_LIMIT") or RATE),
        )
