import os
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

from val_scout.core.game import C9_PAGES, PAGES, PAGES_VAR, PORT, TITLE

RATE = 1200  # requests per client a minute
# The package is installed editable (uv sync), here and in the image: parents[3] is backend/.
BACKEND = Path(__file__).resolve().parents[3]
REPO = BACKEND.parent
# The aggregate-only app database, the one data file a deploy ships, stays out of .cache.
APP_DB = BACKEND / "data/app.duckdb"
CONTRACT = REPO / "contract/openapi.json"
BUILD_DB = REPO / ".cache/build.duckdb"
LOOPBACK = ("127.0.0.1", "::1", "localhost")  # this machine only
MCP_API = f"http://127.0.0.1:{PORT}"
OPEN_ACCESS_ROOT = REPO.parent / "grid-open-access"
# your own GRID Open Access key; only ever read from the environment
OPEN_ACCESS_KEY_VARS = {TITLE: "VAL_SCOUT_KEY"}
EVALUATION_MD = REPO / "docs/evaluation.md"
GRID = "grid"
SINCE = date(2025, 1, 1)


@dataclass(frozen=True, slots=True)
class Settings:
    # Relative to the working directory: an installed package may sit outside the source tree.
    data_dir: Path
    build_db: Path
    app_db: Path
    logos_dir: Path  # team logos beside the app database, never in git
    web_dir: Path | None  # the built frontend served at /, when built
    password: str | None  # the hosted app's shared password (HTTP Basic, any user name)
    cors_origins: tuple[str, ...]  # empty: local pages only
    rate_limit: int
    # the header the host's proxy sets to the client's address (Railway: x-real-ip); None: the
    # socket peer. Only a proxy that overwrites it may be trusted, or a client picks its own key.
    client_ip_header: str | None
    mcp_api: str = MCP_API  # the API the `mcp` command reads
    open_access_root: Path = OPEN_ACCESS_ROOT  # where `open-access sync` downloads
    open_access_keys: dict[str, str | None] = field(default_factory=dict, repr=False)
    # the sources `evaluate` and `export` read from the build database
    sources: tuple[str, ...] = (GRID,)
    # games before this day are not read (None: all); whose teams get team pages (empty: every
    # team): `starter`, the teams of the starter data, or leagues and events, with every team that
    # played Cloud9; `quick` presets both
    since: date | None = None
    pages: tuple[str, ...] = ()
    quick: bool = False

    def __post_init__(self) -> None:
        if self.quick:
            object.__setattr__(self, "since", date(date.today().year, 1, 1))  # noqa: DTZ011
            object.__setattr__(self, "pages", C9_PAGES)

    @property
    def open_access_dir(self) -> Path:  # this game's folder under the root
        return self.open_access_root / TITLE

    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        web = REPO / "frontend/dist"
        origins = env.get("VAL_SCOUT_CORS_ORIGINS") or ""
        app_db = Path(env.get("VAL_SCOUT_APP_DB") or APP_DB)
        return cls(
            data_dir=Path(env.get("STL_DATA_DIR") or "../stl-hackathon-2026-grid-starter"),
            build_db=BUILD_DB,
            app_db=app_db,
            logos_dir=Path(env.get("VAL_SCOUT_LOGOS") or app_db.parent / "logos"),
            web_dir=web if web.is_dir() else None,
            password=env.get("VAL_SCOUT_PASSWORD") or None,
            cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
            rate_limit=int(env.get("VAL_SCOUT_RATE_LIMIT") or RATE),
            client_ip_header=(env.get("VAL_SCOUT_CLIENT_IP_HEADER") or "").lower() or None,
            mcp_api=env.get("VAL_SCOUT_API") or MCP_API,
            open_access_root=Path(env.get("GRID_OA_DIR") or OPEN_ACCESS_ROOT),
            open_access_keys={t: env.get(v) or None for t, v in OPEN_ACCESS_KEY_VARS.items()},
            sources=tuple(
                s.strip() for s in (env.get("VAL_SCOUT_SOURCES") or GRID).split(",") if s.strip()
            ),
            since=_since(env.get("VAL_SCOUT_SINCE")),
            pages=_pages(env.get(PAGES_VAR)),
            quick=env.get("VAL_SCOUT_QUICK") == "1",
        )


# unset: the default; set but empty: no limit
def _since(raw: str | None) -> date | None:
    return SINCE if raw is None else date.fromisoformat(raw) if raw.strip() else None


def _pages(raw: str | None) -> tuple[str, ...]:
    return PAGES if raw is None else tuple(n.strip() for n in raw.split(",") if n.strip())
