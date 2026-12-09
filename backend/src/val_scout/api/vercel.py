# Vercel's entrypoint (`[tool.vercel]` in backend/pyproject.toml): a module-level `app` over the
# app database deployed with it, the same app `val-scout serve` runs
from val_scout.api.app import create_app
from val_scout.core.settings import Settings

app = create_app(Settings.from_env())
