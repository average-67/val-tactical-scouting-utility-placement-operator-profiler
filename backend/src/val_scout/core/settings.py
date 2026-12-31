import os
from dataclasses import dataclass
from pathlib import Path

RATE = 1200
SOURCE = Path(__file__).resolve().parents[1]
REPO = SOURCE.parents[2]
DATA = SOURCE / "data"
CONTRACT = REPO / "contract/openapi.json"
EVALUATION_MD = REPO / "docs/evaluation.md"
DATABASE_URL = "postgresql://vantage@127.0.0.1:5434/vantage-db"


@dataclass(frozen=True, slots=True)
class Settings:
    database_url: str = DATABASE_URL
    logos_url: str | None = None
    password: str | None = None
    cors_origins: tuple[str, ...] = ()
    rate_limit: int = RATE
    client_ip_header: str | None = None

    @classmethod
    def from_env(cls) -> Settings:
        env = os.environ
        origins = env.get("VAL_SCOUT_CORS_ORIGINS", "").split(",")
        return cls(
            database_url=env.get("DATABASE_URL") or DATABASE_URL,
            logos_url=env.get("VAL_SCOUT_LOGOS_URL") or None,
            password=env.get("VAL_SCOUT_PASSWORD") or None,
            cors_origins=tuple(origin.strip() for origin in origins if origin.strip()),
            rate_limit=int(env.get("VAL_SCOUT_RATE_LIMIT") or RATE),
            client_ip_header=env.get("VAL_SCOUT_CLIENT_IP_HEADER", "").lower() or None,
        )
