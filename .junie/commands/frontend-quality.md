---
description: Write a readability task list for the frontend, then do it task by task: drop prose comments, move panel hints into tooltips.
---

Work only in `frontend/`. Goal: code that is easier to read, and pages with less helper text on screen. The app must look and behave the same, apart from the hint text moving into tooltips.

## Step 1: write the task list

Create `docs/frontend-quality-tasks.md` with one checkbox per task, grouped as below. For each task name the files it touches. Then work through the list in order, ticking each box as you finish it. Run the checks at the end of this prompt after every group, and fix what breaks before moving on.

## Group A: remove prose comments

Remove comments that explain what the code does or restate product rules. These three are typical and must all go:

```ts
// Keep the last answer on screen while a new filter loads, and don't refetch what was just read.
// A thrown fetch means the data server did not answer; the banner in the shell shows it until an answer arrives.
```
```ts
// plain text in the URL (?window=2026, not ?window=%222026%22); every page reads its search values as text
```
```ts
/** Each rule as the habit seen and the plan against it. Shares are first choices, not tested against results, and the page says so. */
```

This covers `//`, `/* */` and `/** */` comments in `.ts`, `.tsx` and `.css` files, including JSDoc above components and props.

Keep:

- Tool directives: `oxlint-disable…`, `eslint-disable…`, `@ts-expect-error`, `@ts-ignore`, `/// <reference …>`.
- Lines starting with `shortcut:`.

Never edit generated files: `src/routeTree.gen.ts` and `src/api/generated.ts`.

If a comment warns about a trap that the code cannot show (for example, a browser bug workaround), do not keep it silently. Delete it and list it, with file and line, under "Comments to review" in the task file, so I can decide.

If removing a comment leaves a name unclear, rename the variable or function instead of keeping the comment.

## Group B: move panel hints into tooltips

`Block` in `src/components/scout/dash.tsx` renders its `sub` text as a line under the title. Change `Block` once, so that `sub` shows in a tooltip behind a small info button next to the title, and no longer as a visible line. All 27 `<Block sub=…>` call sites then move together. Example: "Which maps do they ban and pick?" in `src/routes/veto.tsx` should show only the title, with "Share of the series where the map was in the veto…" in the tooltip.

Then find the other places that show the same kind of helper line (the `text-faint` / `text-label` captions in `section.tsx`, `feature-tile.tsx` and the route files), and move them into the same tooltip. Also replace the native `title=` hints in `src/components/scout/rate.tsx`, because `title` never shows on a touch screen.

Tooltip requirements:

- Build one shared component and reuse it everywhere. Use `radix-ui`, which is already installed (Popover, or a Tooltip that also opens on click). Do not add a new package.
- Phones first (375px wide): it opens on tap. On desktop it also opens on hover and on keyboard focus. Escape and a tap outside close it.
- The trigger is a real `<button type="button">` with an `aria-label` that names the panel, for example "About: Which maps do they ban and pick?". The tap target is at least 24×24px.
- Use the existing design tokens and classes for color, radius and shadow. No hard-coded values.
- The text moves word for word. In the veto hint, "—" names the dash shown in empty cells; keep that meaning clear, for example "A dash means: hidden, too few series to publish, or none".
- No animation on scroll. A short fade on open is fine.

Before changing any hint text, search `e2e/` for it. Update the Playwright tests that look for that text, so they open the tooltip first.

## Text rules for anything you write

- No em dashes or en dashes as punctuation. Use commas, colons, parentheses, or two sentences.
- Do not use these words: delve, tapestry, testament, underscores, pivotal, seamless, seamlessly, elevate, foster, harness, landscape, realm, vibrant, intricate, crucial, embark, beacon, symphony, robust, cutting-edge, game-changer, unlock, unleash.
- Short, plain sentences. Sentence case.

## Checks (run from the repository root after each group)

1. `npm --prefix frontend run lint`
1. `npm --prefix frontend run build`
1. `npm --prefix frontend run test`
1. `npm --prefix frontend run e2e`

## When done

Do not commit. Leave all changes uncommitted for my review. In your final message, give the ticked task list, the number of comments removed, the list of hints moved, and anything else you noticed but did not change.
