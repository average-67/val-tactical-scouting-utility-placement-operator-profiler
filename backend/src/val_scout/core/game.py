# What this app is, for the modules that are the same text in the League and VALORANT apps.

NAME = "val-scout"
GAME = "VALORANT"
TITLE = "val"  # GRID's short name of this app's game: the only title it downloads
PORT = 8200
CACHED = 64  # GET answers kept in memory; the app database is read-only while the app runs
COUNT_NOTE = "Every count comes as count of total; grey a total under 8."  # MCP tools
EVALUATES = "run the habit repeat tests for the accuracy page and docs/evaluation.md"

# whose teams get pages: the teams of the starter data by default, the leagues Cloud9 plays in for
# the quick preset
STARTER = "starter"
INTERNATIONAL = ("VALORANT Masters", "Champions")
C9_PAGES = ("VCT Americas", *INTERNATIONAL)
PAGES = (STARTER,)
PAGES_VAR = "VAL_SCOUT_PAGE_EVENTS"
