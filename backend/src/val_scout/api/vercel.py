# Vercel requires a module-level app; see [tool.vercel] in backend/pyproject.toml.
from val_scout.api.app import create_app
from val_scout.core.settings import Settings

app = create_app(Settings.from_env())
