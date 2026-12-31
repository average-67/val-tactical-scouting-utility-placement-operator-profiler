import os

from vantage_database import migrate

migrate(os.environ["DATABASE_URL"])
