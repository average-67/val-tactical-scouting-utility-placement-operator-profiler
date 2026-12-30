"""Tests how feed.py turns readings into places:  python test_feed.py"""

from feed import Track, lists

t = Track()
for at, x in ((0, 0), (2, 200), (4, 400), (5, 9000), (30, 9000)):
    t.place(at, x, 0)
assert t.when(3, 500) == (300, 0), "between two readings: on the line"
assert t.when(4.2, 500) == (400, 0) and t.when(4.8, 500) == (9000, 0), "a jump is not a line"
assert t.when(9, 500) == (9000, 0) and t.when(17, 500) is None, (
    "a long time without a reading: not known"
)
t.alive(6, False)
t.alive(28, True)
assert t.when(7, 500) is None and t.when(30, 500) == (9000, 0), "dead, then back"
assert (
    lists([(1.2, 2), None, (3, 4), None]) == ("[1,NULL,3]", "[2,NULL,4]")
    and lists([None, None]) is None
)
print("ok  places from readings")
