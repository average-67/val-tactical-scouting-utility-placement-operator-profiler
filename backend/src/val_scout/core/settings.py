import os
from dataclasses import dataclass
from pathlib import Path

RATE = 1200  # requests per client a minute
# The package is installed editable (uv sync), here and in the image: parents[3] is backend/.
BACKEND = Path(__file__).resolve().parents[3]
REPO = BACKEND.parent
# The aggregate-only app database, the one data file a deploy ships, stays out of .cache.
APP_DB = BACKEND / "data/app.duckdb"
CONTRACT = REPO / "contract/openapi.json"
BUILD_DB = REPO / ".cache/build.duckdb"


@dataclass(frozen=True, slots=True)
class Settings:
    # Relative to the working directory: an installed package may sit outside the source tree.
    data_dir: Path
    build_db: Path
    app_db: Path
    logos_dir: Path
    demo_dir: Path | None  # the demo the API serves at /, when the repo has one
    password: str | None  # the demo's shared password (HTTP Basic, any user name)
    cors_origins: tuple[str, ...]  # empty: local pages only
    rate_limit: int
    # the header the host's proxy sets to the client's address (Railway: x-real-ip); None: the
    # socket peer. Only a proxy that overwrites it may be trusted, or a client picks its own key.
    client_ip_header: str | None
    mcp_api: str = "http://127.0.0.1:8200"

    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        demo = REPO / "demo"
        origins = env.get("VAL_SCOUT_CORS_ORIGINS") or ""
        app_db = Path(env.get("VAL_SCOUT_APP_DB") or APP_DB)
        return cls(
            data_dir=Path(env.get("STL_DATA_DIR") or "../stl-hackathon-2026-grid-starter"),
            build_db=BUILD_DB,
            app_db=app_db,
            logos_dir=Path(env.get("VAL_SCOUT_LOGOS") or app_db.parent / "logos"),
            demo_dir=demo if demo.is_dir() else None,
            password=env.get("VAL_SCOUT_PASSWORD") or None,
            cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
            rate_limit=int(env.get("VAL_SCOUT_RATE_LIMIT") or RATE),
            client_ip_header=(env.get("VAL_SCOUT_CLIENT_IP_HEADER") or "").lower() or None,
            mcp_api=env.get("VAL_SCOUT_API") or "http://127.0.0.1:8200",
        )
