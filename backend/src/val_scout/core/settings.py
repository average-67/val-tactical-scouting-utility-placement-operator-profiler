import os
from dataclasses import dataclass
from pathlib import Path

RATE = 1200  # requests per client a minute
# On Vercel the project root is backend/, at /var/task, and this file runs from the installed copy
# in /var/task/_vendor/: parents[3] is /var/task either way.
BACKEND = Path(__file__).resolve().parents[3]
REPO = BACKEND.parent
# Keep the aggregate-only app database out of .cache: Vercel may skip that folder entirely.
APP_DB = BACKEND / "data/app.duckdb"
CONTRACT = REPO / "contract/openapi.json"
BUILD_DB = REPO / ".cache/build.duckdb"


@dataclass(frozen=True, slots=True)
class Settings:
    # Relative to the working directory: an installed package may sit outside the source tree.
    data_dir: Path
    build_db: Path
    app_db: Path
    demo_dir: Path | None  # the demo the API serves at /; never on Vercel (a deploy is API only)
    password: str | None  # the demo's shared password (HTTP Basic, any user name)
    cors_origins: tuple[str, ...]  # empty: local pages only
    rate_limit: int
    vercel: bool

    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        demo = REPO / "demo"
        origins = env.get("VAL_SCOUT_CORS_ORIGINS") or ""
        vercel = bool(env.get("VERCEL"))
        return cls(
            data_dir=Path(env.get("STL_DATA_DIR") or "../stl-hackathon-2026-grid-starter"),
            build_db=BUILD_DB,
            app_db=Path(env.get("VAL_SCOUT_APP_DB") or APP_DB),
            demo_dir=demo if demo.is_dir() and not vercel else None,
            password=env.get("VAL_SCOUT_PASSWORD") or None,
            cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
            rate_limit=int(env.get("VAL_SCOUT_RATE_LIMIT") or RATE),
            vercel=vercel,
        )
