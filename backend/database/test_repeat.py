"""Do the same match files give the same rows every time? If not, updates rewrite matches for nothing.   python test_repeat.py"""

import shutil, tempfile
from pathlib import Path

import rows
from config import IDS, WORK
from stage import Stage

with tempfile.TemporaryDirectory(dir=WORK) as tmp:
    ids = Path(tmp) / "ids.duckdb"
    shutil.copy(IDS, ids)
    s = Stage(ids)
    _, tables = rows.build(s)
    wrong = 0
    for name, select in tables.items():
        t = "s_" + name.replace(".", "_")
        s.db.execute(f"create temp table {t} as {select}")
        content = "select count(*), bit_xor(md5_number(whole_row::varchar)) from"
        first = s.q(f"{content} {t} whole_row")
        if any(s.q(f"{content} ({select}) whole_row") != first for _ in range(3)):
            wrong += 1
            print("not the same every time:", name)
print("every table comes out the same" if not wrong else f"{wrong} WRONG")
raise SystemExit(bool(wrong))
