import psycopg

from vantage_database import CHECKS, MIGRATIONS, migrate


def test_a_second_run_changes_nothing_but_keeps_the_views(empty: str) -> None:
    migrate(empty)
    before = _content(empty)
    migrate(empty)
    assert _content(empty) == before
    assert before


def test_the_last_file_is_the_version_of_the_tables(empty: str) -> None:
    migrate(empty)
    newest = max(path.stem for path in MIGRATIONS.glob("[0-9]*.py"))
    with psycopg.connect(empty) as db:
        found = db.execute("select version_num from data_loading.alembic_version").fetchone()
    assert found == (newest.split("_")[0],)


def test_an_empty_database_passes_the_checks(db: psycopg.Connection) -> None:
    found = db.execute(CHECKS.read_bytes()).fetchall()
    assert found
    assert {wrong for _, wrong in found} <= {0, None}


def _content(url: str) -> list[tuple]:
    with psycopg.connect(url) as db:
        return db.execute(
            "select schemaname, viewname, definition from pg_views "
            "where schemaname in ('public', 'api') order by 1, 2"
        ).fetchall()
