---
name: humanizer
description: Humanize VAL frontend copy (labels, notices, empty and error states, tooltips) with a Vale check and a rewrite pass. Use after adding or editing user-facing strings in the VAL repo's frontend/src, or when asked to humanize or de-AI its UI text.
---

# Humanizer

Vale reads JSX text and string literals in `frontend/src/**/*.{ts,tsx}` (tests and generated files left out) with the `Humanizer` style in `frontend/.vale/Humanizer/`. Its rules are rules.md section 1: banned words, dashes used as breaks, AI sentence shapes.

## Steps

1. From `frontend/`, run `npm run lint:copy`.
2. Rewrite each flagged string in plain words that say what the screen shows. Rerun until it exits 0 with `0 errors`.
3. Reread every string you touched for the tells Vale misses, since it sees one string fragment at a time:
   - a shape split across fragments: `{a} — {b}` in JSX, "not just" in one string and "but" in the next;
   - hype, filler and hedging outside the word list: "powerful", "simply", "really", "Oops", exclamation marks, sparkle or rocket emoji;
   - Title Case where the app uses sentence case;
   - a label too long for a 375px screen.
   Done when each touched string passes all four.

Rewrite the copy only: identifiers, keys, class names, API codes and test fixtures stay as they are.

## A false positive

When a flag hits a game or entity name (Brimstone's Stim Beacon), add a lookbehind to that token in the rule file, as `beacons?` has in `Words.yml`. Keep the rest of the rule on.

For README, docs and pull request prose, use `.agents/skills/avoid-ai-writing`.
