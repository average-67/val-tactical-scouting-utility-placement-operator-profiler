import os

import numpy as np  # ty: ignore[import-not-found]

from val_scout.core.rules import FORECAST_FROM
from val_scout.dao.store import Store, connect
from val_scout.schemas.enums import VetoAction
from val_scout.services.veto.form import Weights, book, reasons

SCALE = np.array([1, 1, 1, 0.05, 1, 0.05])
RIDGE = 2.0
STEPS, RATE = 4000, 0.02


def choices(found):
    out = {action: [] for action in VetoAction}
    for i, held in enumerate(found.vetoed):
        if held.at >= FORECAST_FROM or not found.pool(held.at):
            continue
        forms = dict(zip(held.teams, found.forms(held.teams, held.at), strict=True))
        first, second = held.teams
        taken = [
            (t.action, forms[t.team], forms[second if t.team == first else first], t.map, t.open)
            for t in found.turns[i]
            if t.team in forms
        ]
        taken += [
            (VetoAction.decider, forms[first], forms[second], name, forms[first].maps)
            for _, action, name in held.steps
            if action == VetoAction.decider
        ]
        for action, mine, theirs, name, open_maps in taken:
            maps = [m for m in open_maps if m in mine.maps]
            if name in maps:
                rows = np.array([reasons(action, mine, theirs, m) for m in maps], dtype=float)
                out[action].append((rows / SCALE, maps.index(name)))
    return out


def fit(tried):
    weights = np.zeros(len(SCALE))
    for _ in range(STEPS):
        slope = 2 * RIDGE * weights
        for rows, taken in tried:
            score = rows @ weights
            chance = np.exp(score - score.max())
            slope += rows.T @ (chance / chance.sum()) - rows[taken]
        weights -= RATE * slope / (len(tried) + 2 * RIDGE)
    return Weights(*(round(float(w), 2) for w in weights / SCALE))


def main():
    store = Store(connect(os.environ["DATABASE_URL"]), detail_only=True)
    for action, tried in choices(book(store)).items():
        print(action.value, len(tried), fit(tried))


if __name__ == "__main__":
    main()
