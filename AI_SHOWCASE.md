# One agent builds, another one looks for the problem

Two people built this scouting tool for VALORANT coaches in under a month. Claude Code wrote most of the backend. JetBrains tools had the other job: finding what was wrong with it. Junie and Air reviewed, DataGrip and WebStorm checked the data and the code, Qodana checked every pull request.

![The loop: build, review, check, fix, merge](docs/img/2026-12-22-review-loop.svg)

The reviewer never edits. We check each finding against the code before anyone fixes it, and a fix starts with a test that fails.

![47 of 77 reviews led to a change, 21 found nothing, 9 were turned down](docs/img/2026-12-22-review-results.svg)

## Four cases

### The test that got three tries

The "Choose opponent" list should show only teams the scouted team has met.

1. The first test checked that no option was disabled. Junie pointed out that a list of every team would pass.
1. The second counted the options: 6 of 160 teams. Junie pointed out that six wrong teams would pass.
1. The third looks for each team by name. Break the list on purpose and it fails with 159 options ([PR #104](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/104)).

**Learned:** ask the reviewer "what bug would this test miss?", then ask again.

### Why does the export take 22 minutes?

Junie read the code without running it and named two causes, in order. A profiler agreed: one search took 1,513 of 1,840 seconds, and half of that repeated work already done. After the fix the export went from 1,327 to 907 seconds, with every table identical.

**Learned:** let one tool guess and another measure. Neither alone would have been enough to act on.

### A question that led to a bug

DataGrip showed veto answers for only 17 of 146 teams. Junie traced it: the data rarely records vetoes, so 17 was right. On the way it noticed something nobody had asked about: some rates counted in rounds were labelled "maps". It fixed that with a failing test first ([24d60d3](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/3/commits/24d60d3a0ce633159c74d24bc09501bd59db8052)).

**Learned:** ask agents to list what else they notice, and decide yourself what to fix.

![DataGrip: how many teams have each feature](docs/img/2026-12-09-datagrip-feature-coverage.png)

### Another team's logo

A script looked up team logos by name. Junie saw that a name which begins like another could bring back a different organisation's logo. Sister teams now come from a fixed list ([PR #77](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/77)).

**Learned:** review one-off scripts too. Their mistakes end up on screen.

## We planted ten bugs

We wanted to know how far to trust a clean review. So Claude Code hid five bugs in a copy of each app's backend, picked so that every one of our tests still passed. Junie Lite then reviewed each copy once, without being told.

![Junie Lite found 1 of the 10 planted bugs: 1 of 5 in the VALORANT app, 0 of 5 in the League app](docs/img/2026-12-22-planted-bugs.svg)

It found one: team ratings no longer faded between seasons. It missed nine, such as a survival rate that counted deaths instead of rounds. It also reported five problems we had not planted. Two were real, and both are fixed. In this app it noticed that our accuracy test ranked a player's agents by a different rule than the page does.

The same model did much better with a narrow task. Given five described bugs in one small module, it wrote a failing test for each and fixed all five in under three minutes. Our second look found one mistake in that fix.

**Learned:** "no findings" from one wide review proves little. Ask about one file and one question at a time, and use a second reviewer. This was one run per app with the light model, so it says nothing about larger models.

## Where agents were wrong

- Air's first big review gave 24 leads. 17 were real, 3 were not, and 4 could not be settled without opening the licensed data.
- Our Markdown formatter broke the settings of 7 agents and 20 skills on 15 December. Nothing failed, so nobody noticed for a week ([PR #135](https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler/pull/135)).
- Nine reviews raised something we checked and turned down.

This is why a finding is checked before it is fixed, and a fix is read before it is merged.

## Limits we hit, and what we did

- **Tokens.** Real work uses a lot of them: three reviews of one frontend plan took 5.2 million. They found real bugs, so it was worth it, but on our heaviest day we used up our credits. Junie Lite, the lighter model, kept us going and proved good enough for focused reviews and small fixes. For full-time production work we would want a larger allowance.
- **Open project only.** In our setup the IDE's tools for agents saw just the project open in the IDE. We run each task in its own copy of the repository, so we opened the right copy first or left those checks for the end.

None of this stopped us. It changed how we work: small tasks, a clear question, and the big model only where it pays off.

## Check it yourself

Every session is a row in the [log](docs/jetbrains.md#log): the task, what the tool did, and what we kept. No GRID files, raw events or IDs appear here.
