---
description: Review the design reference against the frontend and write a task list for Claude Code agents to carry out. Plan only, no code changes.
---

You are planning, not building. Do not change any file except the two named at the end.

## What to compare

- **The reference:** `C:\Users\FSOS\Desktop\scout-design-v4\val.html`, a static mockup. The look I chose is set by this query string:

  `?ornament=none&corner=soft&title=plain&hfont=mono&lfont=code&field=horizon&bars=solid&surface=raised2&bg=grain&density=comfy&crawl=off&motion=lively&hover=glow&topbar=both&pixels=some&tone=game&layout=sidebar&terrain=contour&tgap=wide&tspeed=lively&pointer=star&shadow=soft&theme=dark&depth=black&hero=art`

  Each parameter becomes a `data-*` attribute on `<html>`. The rules for each one are in `looks.css` and `ui.js` in the same folder. `README.md` there explains the parts. If you cannot read files outside the project, stop and tell me.
- **The app:** the React app in `frontend/`. Start with `src/index.css` (tokens), `src/components/scout/shell.tsx` (sidebar and `PageHead`), `src/components/scout/dash.tsx` (`Block`, `Verdict`), `src/components/scout/pixel-map.tsx` (page backdrop) and `src/main.tsx`.

Read `AGENTS.md`, `frontend/AGENTS.md` and `rules.md` first. Every task must follow them.

## Decisions already made

- **Restyle only.** Colors, fonts, radii, sidebar, card style, the page header (map art and the pixel horizon) and the page backdrop. Every page keeps its data, its text and its layout of panels. Do not rebuild any page into the reference's cards.
- **Drop the parts that break the rules:** the hover glow, the glowing or blurred top bar, film grain, load-in animation and counting numbers, the pointer star, and controls that lean toward the pointer. The contour backdrop and the pixel horizon stay, but they do not move.
- **Skip:** the Design panel, presets, the URL switches and the Ctrl K palette.
- **Keep the app's names and wording:** the app is Roundbook, not "Scout". Keep the nav groups and labels in sentence case.
- **Hints stay in tooltips.** Do not bring back the visible "how to read" line under each card. Another task (`.junie/commands/frontend-quality.md`) moves hint text into tooltips and removes prose comments. Design tasks must not undo that work, and must not add comments.
- **No commits.** Changes stay uncommitted until I review them.

## Write the task list

Write `docs/plans/design-tasks.md`. Claude Code will carry it out: the main session (Opus) runs each task through a Sonnet subagent and checks the plan and the result with the Opus advisor.

Start the file with this block, as written:

```md
# Design tasks: scout-design-v4 look in the frontend

Written by Junie from a review of `scout-design-v4/val.html` against `frontend/`.

How to run this file (Claude Code):
1. Take the first unticked task. Call the advisor before starting it.
2. Give the task to the subagent it names, with the task text and the files it lists. Subagents run on Sonnet.
3. Run the task's checks. Call the advisor before marking it done.
4. Tick the box, and note under the task anything you changed from the plan.
5. After the last task, run `design-reviewer` and then `visual-qa` over the whole change, and add one row to the Log in `docs/jetbrains.md`.
No commits.
```

Then one section per task, in the order they should run:

```md
## [ ] 1. <short title>
- Agent: <layout-designer | motion-designer | dataviz-designer | copy-editor>
- Files: <paths>
- Change: <what to change, with the exact values from the reference: hex colors, font, size, radius, spacing>
- Done when: <what to check, at 375, 768 and 1440 px>
- Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`
```

Rules for the tasks:

- Small: one area per task (tokens, fonts, sidebar, page header, backdrop, cards, bars and chips, light theme check).
- Tokens first. Every color and size goes into `src/index.css` as a token. Components use tokens only, never hex or rgb.
- Give exact values. Read them from the reference with the chosen parameters applied (open the page in a browser if you can), not from memory.
- Phones first: each task says how it looks at 375 px.
- Keep the light theme and the print styles working. Say which task checks them.
- If the reference needs an image the app does not have (the Ascent splash), name the file, its source in the content catalog, and the `public/val/SOURCE.md` line to add.
- List anything in the reference you think should not be copied, with the reason, under "Left out" at the end of the file.

## Log it

Add one row to the Log in `docs/jetbrains.md` for this review, in the table's format: today's date, zdtexus, Junie, the task, what you did, "Pending" in "Kept or changed", and `docs/plans/design-tasks.md` as evidence.

When done, tell me the number of tasks and anything you could not check.
