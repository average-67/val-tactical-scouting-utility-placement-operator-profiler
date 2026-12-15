# Design agents

Seven Claude Code agents for UI work on the Hackathon frontends. Each one is a Markdown file in `.claude/agents/`. They all follow `rules.md`, which now also covers phones (section 4) and motion with no scroll-driven animation (section 5).

## Setup

1. Open Claude Code in this repository's root folder, where `.claude/agents/` lives.
1. If Claude Code was already running when the files were added, restart the session.
1. Type `/agents` to see the list, edit an agent, or change its model and tools.

## How to call an agent

Name it in your message:

```
Use layout-designer to rebuild the draft board so it works on phones.
Use motion-designer to animate the filter panel open and close.
Use design-reviewer on the files changed in the last task.
```

Claude also picks an agent by itself when your request matches its description. You can type `@` and pick the agent from the list too.

An agent starts with no memory of the chat. Tell it which project, page or files to work on. Its report comes back to the main chat, and Claude passes on what matters.

## The agents

| Agent | Does | Edits files | Skills it reads |
| -- | -- | -- | -- |
| layout-designer | Static layout, grid, spacing, type, phone to desktop | Yes | responsive-design, layout-grid, spacing-system, typography-scale, visual-hierarchy, readable-measure, fitts-law |
| motion-designer | Transitions, enter and exit, data-change motion, loading states | Yes | motion-system, animation-principles, micro-interaction-spec, feedback-patterns, loading-states |
| design-reviewer | Ranked review against rules.md, mobile, accessibility, density | No | heuristic-evaluation, critique-visual-hierarchy, critique-affordance, critique-information-density, accessibility-audit, design-qa-checklist |
| copy-editor | UI text, empty and error states, docs and comments | Yes (text only) | ux-writing |
| visual-qa | Looks at the running app at 375, 768 and 1440px | Told not to (has all tools for the browser) | design-qa-checklist |
| dataviz-designer | Recharts charts, stat tiles, KPI rows | Yes | data-visualization, plus the installed `dataviz` skill |
| figma-sync | Figma pages and frames from code, or code from Figma | Has all tools; works in Figma | none |

## Typical chain for a new screen

1. **layout-designer** builds the static screen, phone first.
1. **dataviz-designer** adds charts if the screen has any.
1. **motion-designer** adds motion where something changes.
1. **copy-editor** cleans the text.
1. **design-reviewer** reviews the code and lists problems.
1. **visual-qa** checks the real page at three widths.
1. Fix what 5 and 6 found, then run design-reviewer once more.

One message can run the whole chain:

```
Build the operator profile page on the val project. Use layout-designer, then motion-designer,
then design-reviewer, then visual-qa. Fix blockers before you finish.
```

## Motion: what is allowed

Allowed: motion triggered by a tap, click, key, filter change, open or close, or by new data arriving.

Not allowed: parallax, reveal-on-scroll, scroll-jacking, pinned storytelling sections, scroll-linked progress, and long pages that exist to play animations as you scroll. motion-designer refuses these, and design-reviewer flags any of `useScroll`, `scrollYProgress`, `whileInView`, `useInView`, `animation-timeline`, `view-timeline`, `parallax` as a blocker.

## Phones

Every agent treats 375px as the base screen. design-reviewer checks the code for phone problems, and visual-qa checks the rendered page. The full list is in `rules.md` section 4.

## Requirements and limits

- **visual-qa** needs a browser tool in the session (the built-in browser pane or Claude in Chrome). Without one it stops and says so.
- **figma-sync** needs a connected Figma tool. Without one it stops and says so. It never removes Figma pages; it adds new ones next to the old.
- **design-reviewer** has read-only tools, so it cannot change the work it checks. **visual-qa** gets every tool (it needs the browser and `npm run dev`) and is told not to edit.

## Skills

The skills live in `.claude/skills/`. They are copied unchanged from [owl-listener/designer-skills](https://github.com/owl-listener/designer-skills) (MIT, license in `.claude/skills/LICENSE-designer-skills.txt`). Only the ones these agents use were copied. Where a skill disagrees with `rules.md` (gradients in color systems, shimmer loaders, bounce and pulse effects), rules.md wins, and each agent says so.

You can also call a skill yourself in the main chat, for example `/responsive-design` or `/accessibility-audit`.

To install the whole pack (around 110 skills plus commands such as `/responsive-audit`), type these in Claude Code yourself:

```
/plugin marketplace add Owl-Listener/designer-skills
/plugin
```

Then tick the collections you want in the Discover tab. The full pack adds many skill descriptions to every session, so install only the collections you use.

## Adding or changing an agent

Copy one of the files in `.claude/agents/` and edit it, or use `/agents`. The header fields:

- `name`: the agent's id.
- `description`: when Claude should use it. Keep it in quotes.
- `tools`: which tools it gets. Leave it out to give the agent every tool in the session.
- `model`: `opus`, `sonnet` or `haiku`.

The text below the header is the agent's instructions.
