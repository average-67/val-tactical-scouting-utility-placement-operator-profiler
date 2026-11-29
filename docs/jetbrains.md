# JetBrains tools

How we used JetBrains tools, with evidence. The Tools table becomes the Tooling Explanation on Devpost; the Log becomes `AI_SHOWCASE.md` for the Best AI-Powered Workflow Story bonus prize.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| PyCharm | backend |  |
| DataGrip (or PyCharm's database tools) | exploring the DuckDB cache |  |
| WebStorm | frontend |  |
| JetBrains Air | agent tasks and agentic code review |  |
| Junie | coding agent |  |
| AI Assistant | chat, inline help and commit messages |  |

Highlights link to the best Log rows, pull requests or screenshots.

## Evidence in this repository

| Where | What it shows |
| -- | -- |
| `.idea/inspectionProfiles/` | shared project inspection profile |
| `.air/review/review-prompt.md` | the checklist for Air code review |
| `.junie/rules/project.md` | Junie rules: commit and pull request attribution, tasks, this Log |
| `.aiassistant/rules/` | AI Assistant project rules |
| `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md` | guidelines that Junie and Air agents follow |
| `docs/plan.md`, `docs/tasks.md` | the spec-driven workflow JetBrains recommends for Junie |
| Commits | `git log --grep "Co-authored-by: Junie"` and `git log --grep "Assisted-by:"` |
| Pull requests | the JetBrains tools ticked in each description |
| `CHANGELOG.md` | the assisting tool next to each change |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Log

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | bury7 | Junie | Draft the plan and task list | Filled in the approach and three phases mapped to the requirements; wrote the phase tasks with checkpoints | Kept the phases and most tasks; trimmed the approach, fixed phase links and owners, added map outlines and the generated API hooks | [plan](plan.md), [tasks](tasks.md) |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Pending developer review | [requirements](requirements.md), [AGENTS.md](../AGENTS.md), [tasks](tasks.md) |
| 2026-11-30 | bury7 | Junie | Review project setup changes | Reviewed the documentation and tooling patch, restored post-merge dependency sync, and excluded machine-specific IDE settings | Kept the phased plan; corrected frontend guidance and the shared IDE evidence description | [plan](plan.md), [tasks](tasks.md) |
