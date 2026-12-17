# Animation performance

How the frontend can cut main-thread work, paint and battery use from its animations, phones first. Research notes dated 2026-12-17. Every claim links to its owner (spec, MDN, Chrome docs, Chromium or Mozilla or WebKit trackers). Claims I could not confirm from a primary source are marked **unconfirmed**. The house rules still hold: motion only on user action or data change (cards reveal on scroll), respect `prefers-reduced-motion`, and keep the "dot-in" clip-path look.

## 1. Summary

Ranked by payoff over effort.

1. **Stop the infinite loops that ignore reduced motion.** `late-in` runs `pulse` forever (`styles/motion.css:44`) and `Skeleton` uses `animate-pulse` (`components/ui/skeleton.tsx:8`). The reduced-motion rule (`styles/index.css:295-297`) only sets `animation-duration: 0.01ms`, so an infinite animation keeps running at that duration. Fix: add `animation-iteration-count: 1 !important` there (or `animation: none` for the pulse). Skeletons also break the "motion only on action or data change" rule while they are visible. One line, no look change.
1. **Replace the per-element `getAnimations()`/`startTime` rAF in `use-stagger.ts`.** It runs one `requestAnimationFrame` per staggered element, after every render of `FilterPanel` and `TeamList`. The same stagger is already expressed by `--d` plus `animation-delay`; the rAF only back-dates the start so re-rendered siblings do not restart. Set `--d` once per element (already guarded by `slot`) and drop the rAF, or run one rAF for the whole batch. Touches `hooks/use-stagger.ts`.
1. **Keep the clip-path look, but limit where it runs.** `clip-path` is main-thread paint in WebKit and Gecko, and composited in Chromium only under conditions I could not pin to a version (section 3.1). Checked in the code: already true, no change made. Inside `useStagger` roots (filter bar, team list) items get 240 ms turns for a 220 ms animation, so at most one runs at a time; chips in popovers and the filter dialog have `animation: none`; elsewhere the `:nth-child` fallback groups are two to five chips.
1. **Make card hover cheap.** Checked in the code: cards never repaint a shadow on hover. `.lift:hover` sits in `@layer components`, so the unlayered `.bg-card.rounded-lg` shadow and the `bg-card` and `border-border` utilities win on every card; only the small shell nav links get the hover shadow, in light theme. The one change made: the dead `box-shadow` entry is dropped from the reveal transition (`motion.css:21`). A pseudo-element shadow would add a hover shadow cards do not have today.
1. **Add `content-visibility: auto` to `Block` cards on screen** (`components/shared/layout.tsx`), with `contain-intrinsic-block-size: auto 320px`, under `@media not print`. Paint containment clips the card's descendants, not its own shadow: checked in Chrome (section 3.8).
1. **Slim down the reveal observer.** `reveal.ts:122-132` runs a `MutationObserver` on `body` for every class change in the subtree, and `motion.css:21-29` uses `:not(.reveal *)` descendant selectors on `.bg-card.rounded-lg`. Replace with a class on the cards set by the observer, then measure with Selector stats before and after (section 4). Touches `lib/app/reveal.ts`, `styles/motion.css`.

What is already fine: the backdrop engine pauses on `visibilitychange`, under reduced motion, caps at 30 fps, caps DPR and pixel count, and stops after idle (`backdrop/engine.ts:3-7,60-80,100`). It does not pause when offscreen, but the canvas is `fixed inset-0`, so it is always on screen. `reveal.ts` uses `IntersectionObserver`, not scroll listeners.

## 2. Inventory

Thread column: **C** = compositor, **M** = main thread (style, layout or paint every frame). "Chromium" means Chrome and Edge. Engine claims are sourced in section 3.1; where a cell says "?" it is unconfirmed.

| Animation | File:line | Property | Trigger | Chromium | WebKit | Gecko | Cost estimate |
| -- | -- | -- | -- | -- | -- | -- | -- |
| `dot-in` chips | `motion.css:9,39` | `clip-path` (inset with round) | mount, data change | C if composited clip-path applies (conditions below), else M | M | M (fallback to main thread) | Medium. Repaint per frame per chip, times chip count |
| `dot-fill` | `motion.css:9,43` | `background-color`, 150 ms | mount | C only via native paint worklet, M fallback | M | ? | Low each, adds a second animation per chip |
| `wipe-in` | `motion.css:13,40` | `clip-path` | mount | as `dot-in` | M | M | Low to medium |
| `pop-in` / `pop-out` | `motion.css:11-12,41-42` | `clip-path` with `round` | popover or dialog open and close | as `dot-in` | M | M | Medium, one big element |
| `chip-in` | `motion.css:6,38` | `transform: scale` | selecting a chip | C | C | C | Low |
| `sub-up` | `motion.css:8,27,37` | `opacity`, `translate` | page head, card children on reveal | C for opacity; `translate` unconfirmed | same | same | Low |
| `word-up` | `motion.css:7,46` | `opacity`, `translate` | page heading words | as above | as above | as above | Low |
| Card reveal | `motion.css:21-22` | `opacity`, `translate` | scroll into view (IO) | C / C? | same | same | Low per card; big layer count if many cards revealed at once |
| Heading reveal | `motion.css:23-26` | `opacity`, `translate` | scroll into view | as above | as above | as above | Low |
| Card hover | `index.css:286-287`, `motion.css:21` | `translate`, `box-shadow`, `border-color`, `background-color` | hover (fine pointer only) | translate C?, rest M (repaint) | M | M | Medium: large blurred shadow repainted per frame for 150 ms |
| `mark-draw` | `motion.css:4,35-36` | registered custom prop `--draw` driving `mask-image` | hover or focus on brand mark | M | M | M | Low, one element, 640 ms |
| `nav-ind-in` | `motion.css:5,34` | `opacity` | nav change | C | C | C | Low |
| `late-in` + `pulse` | `motion.css:44-45` | `visibility`, `opacity` (infinite, 2 s) | skeleton shown | C (opacity) | C | C | Low per frame but infinite, and not stopped by reduced motion |
| `animate-pulse` | `ui/skeleton.tsx:8` | `opacity` (infinite) | skeleton shown | C | C | C | Same as above |
| Intro slide-out | `motion.css:51-52` | `transform`, `opacity` | first visit of session | C | C | C | Low |
| `intro-mark` | `motion.css:54,59` | `opacity`, `transform`; static `box-shadow` 48px/36px | intro | C | C | C | Low |
| `intro-run` | `motion.css:57,60` | `transform`, infinite | intro | C | C | C | Low, intro only |
| Intro canvas | `components/app/intro.tsx:104-109` | canvas `fillRect` per cell per frame, own rAF, no fps cap | intro only | M | M | M | Medium for up to MAX ms; rAF pauses in hidden tabs, no cap, no visibility handling |
| Backdrop canvas | `backdrop/engine.ts:60-80`, `backdrop.tsx` | canvas 2D, 30 fps cap | pointer move (mouse only), scene change | M | M | M | Low: idle after 2.6 s, paused when hidden |
| Backdrop fade | `backdrop.tsx` (`transition-opacity duration-300`) | `opacity` | scene change | C | C | C | Low |
| Leave animations | `lib/app/leave.ts:50-65` | `clip-path` via WAAPI, `fill: 'forwards'` | removing a chip, closing filter dialog | as `dot-in` | M | M | Low; held for 600 ms after finish, then cancelled |
| Heat layer fade | `map/heat-layer.tsx:162-163` | `opacity` via WAAPI | heat data change | C | C | C | Low (canvas redraw is the real cost) |
| Head art fade | `page-head/head-art.tsx:16-24` | `opacity` transition | head art change | C | C | C | Low |
| Stagger fix-up | `hooks/use-stagger.ts:12-34` | sets `--d`, `CSSAnimation.startTime` | after every render of `FilterPanel` and `TeamList` | M | M | M | One `querySelectorAll` plus one rAF per new element |
| Board/dnd rAFs | `report/board.tsx:119,183`, `report/dnd.ts:191` | focus restore only | keyboard action | n/a | n/a | n/a | None (not animations) |

The `report/panel.tsx` and `report/report-editor.tsx` files contain no animation APIs (no hits for the grep list below).

Grep used: `animate(`, `requestAnimationFrame`, `getAnimations`, `@keyframes`, `will-change`, `IntersectionObserver`, `prefers-reduced-motion`, `visibilitychange`, `content-visibility`, `@property`. There is no `will-change` and no `content-visibility` anywhere in `frontend/src`.

## 3. Findings

### 3.1 What runs on the compositor

- Chromium: the compositor thread "processes input events, performs scrolling and animations"; effects that need no layout, pre-paint or paint "can be run entirely on the compositor thread and skip the main thread" ([RenderingNG architecture](https://developer.chrome.com/docs/chromium/renderingng-architecture)). Chrome's own list of composited-by-default properties is `opacity`, `filter` and `transform`; the same post says `background-color` and `clip-path` "will soon join the list" ([Chrome blog](https://developer.chrome.com/blog/hardware-accelerated-animations)). The post gives no version for either.
- Chromium `clip-path`: it is now implemented. A Chromium commit of 2025-12-09 re-caps the mask image size of "cc clip-path animations" because unbounded masks caused "excess tile creation, high compositor memory use, and slow rasterization"; the cap is the union of the keyframes, and for `clip-path: none` it falls back to the paint cull rect ([chromium commit 8848324](https://chromium.googlesource.com/chromium/src.git/+/884832459282c685ed9a616f6b78cd39d989e5a5)). A January 2026 WebKit comment by a Chromium engineer says Chromium "is close to launching" it ([WebKit bug 185816](https://bugs.webkit.org/show_bug.cgi?id=185816)), and a Firefox bug comment says it is "fixed in Chrome Canary, and ready to ship soon" ([Bugzilla 1619465](https://bugzilla.mozilla.org/show_bug.cgi?id=1619465)). **Unconfirmed:** the chromestatus entry, the exact Chrome milestone, and whether it is on by default today. I searched chromestatus and found no entry. The older [paint-dev thread](https://groups.google.com/a/chromium.org/g/paint-dev/c/3bXUo0X3C5I) explains the design limits (general shapes need a painted mask; rounded corners are hard). Treat the `round 3px` corners in `dot-in` as the likeliest reason a keyframe falls back to the main thread (inference, not confirmed).
- Chromium `background-color`: composited through a paint worklet; when an element is not painted by the background-color paint worklet the animation "should fallback to the main thread" ([Chromium review thread](https://groups.google.com/a/chromium.org/g/blink-reviews-animation/c/uGAnLOPS31o)). The same search showed a 2021 patch cutting dropped frames from 72% to 1% with 50 elements animating `background-color` ([review thread](https://groups.google.com/a/chromium.org/g/blink-reviews-style/c/6l7enY1Yfus)). Milestone **unconfirmed**.
- Chromium individual `translate`/`rotate`/`scale` properties: **unconfirmed** as compositor-eligible from a primary source. `chip-in` uses `transform` and is safe. `translate` is used in the reveal rules; if it falls back, the cost is still small.
- WebKit: `clip-path` animations run on the main thread today ([WebKit bug 185816](https://bugs.webkit.org/show_bug.cgi?id=185816), status NEW, a pull request linked June 2026). WebKit's `opacity` and `transform` composite (not sourced here; **unconfirmed** from a WebKit primary).
- Gecko: off-main-thread animation was enabled for `opacity` and `transform` ([Bugzilla 980770](https://bugzilla.mozilla.org/show_bug.cgi?id=980770), fixed for Firefox 41/42). `clip-path` compositor work is open and unassigned ([Bugzilla 1619465](https://bugzilla.mozilla.org/show_bug.cgi?id=1619465)); Firefox 94 added a flag that falls back to the main thread when a clip-path animation is not compositable ([Bugzilla 1718701](https://bugzilla.mozilla.org/show_bug.cgi?id=1718701), as listed in search results; **page not read, treat as unconfirmed**). `background-color` and `border-color`: **unconfirmed**.
- `box-shadow`, `border-color`, and layout properties are on no engine's compositor list I found. web.dev says only `transform` and `opacity` avoid layout and paint, and that other animations "require more work" ([web.dev](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count), older article).
- Main-thread animations resample styles before each repaint, "almost the same as" a `requestAnimationFrame` callback ([MDN animation performance](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance)).

What this means for the dot-in look: it can be kept, but on WebKit (every iPhone browser) and Firefox it is a main-thread repaint of the chip each frame. The only way to make it compositor-only everywhere is to change the technique (for example, scale a pre-rendered pseudo-element), which changes the look. Keep it, keep it short (220 ms already), and cap the count.

### 3.2 CSS animations, WAAPI, rAF

- CSS animations and transitions and `requestAnimationFrame` cost about the same on the main thread; the win comes only when the property can be composited ([MDN](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/CSS_JavaScript_animation_performance)). WAAPI was "designed to underlie" CSS animations and transitions and is "one of the most performant ways to animate on the Web" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Using_the_Web_Animations_API)). Whether a WAAPI animation reaches the compositor depends on the property and on the engine, not on the API (inference from the two sources above).
- Browsers can reduce the update rate of CSS animations in hidden tabs ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_animations/Using_CSS_animations#performance)). rAF is paused in background tabs "to improve performance and battery life" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)).
- `fill: 'forwards'` "is not recommended" to persist an effect: "the browser has to maintain the state of the animation while it is still active," and animation styles beat specified styles in the cascade. The recommended alternative is `commitStyles()` then `cancel()` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Using_the_Web_Animations_API), [commitStyles](https://developer.mozilla.org/en-US/docs/Web/API/Animation/commitStyles)). Browsers auto-remove a finished filling animation only when another animation overrides every effect; otherwise it stays until cancelled ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API/Using_the_Web_Animations_API)). `leave.ts` is correct on this: the element is removed or the dialog closed, then the animations are cancelled after 600 ms. Cancelling right in `onfinish` is cheaper, and the delay is only needed if something reads the clipped state.
- Fill mode `forwards` also acts like `will-change` for the animated properties and keeps any stacking context ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_animations/Using_CSS_animations#performance)). The `backwards` fill used by `dot-in`, `wipe-in`, `word-in` and `head-sub` only holds the first keyframe during the delay, so it does not keep layers alive afterwards.
- `getAnimations()` and `startTime`: I found no primary source that gives a per-call cost. `Animation.startTime` is documented as the timeline time at which playback begins, and writing it moves playback; Firefox rounds the value to 0.02 ms, Safari to 0.001 ms ([MDN startTime](https://developer.mozilla.org/en-US/docs/Web/API/Animation/startTime)). **Unconfirmed:** cost of `getAnimations()` (it forces a style flush in the spec, but I did not verify that against the [Web Animations spec](https://www.w3.org/TR/web-animations-1/)). Measure it (section 4) rather than assume. Writing `startTime` on a `CSSAnimation` also retimes the compositor animation, so on engines that composite it the animation is re-sent to the compositor (inference).

### 3.3 `will-change`

- It is "a last resort to try to deal with existing performance problems", not a way to anticipate them; set it slightly ahead of the change and remove it afterwards, because in a stylesheet it makes the browser keep the optimization "for much longer than it is needed" ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/will-change)). Excess use means "excessive memory use" and worse performance ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/will-change)).
- Do not put it inside `@keyframes`; animated properties are already treated as if listed ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/will-change)). Browsers may skip promotion when too many elements ask ([W3C CSS Will Change](https://www.w3.org/TR/css-will-change-1/)). `will-change: opacity` creates a stacking context even at opacity 1 (same spec). Every layer costs memory and GPU upload, which matters on low-memory phones ([web.dev](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count)).
- For this app: add none. Cards already animate only on reveal and the animation itself promotes. The one case worth trying is `.lift`, and only if the pseudo-element shadow in 3.5 shows a repaint in Paint flashing; set it on `pointerenter`, not in CSS.

### 3.4 Selector and style recalc

- Blink splits style work roughly half selector matching, half computed-style construction; worst case is "elements multiplied by selector count"; positional selectors like `:nth-last-child(-n+1) .title` are costly ([web.dev](https://web.dev/articles/reduce-the-scope-and-complexity-of-style-calculations)). Measure with Selector stats ([Chrome docs](https://developer.chrome.com/docs/devtools/performance/selector-stats)).
- `:has()`: WebKit built ":has-specific caching and filtering optimizations" and reports it performs well even on large DOMs ([WebKit blog](https://webkit.org/blog/13096/css-has-pseudo-class/)). The post gives no author advice. **Unconfirmed:** any engine-published cost for `li:has(> :is(.dot-in, .wipe-in))` combined with `:nth-child(n+k)`. The five `:nth-child` rules at `motion.css:16-20` each test `.dot-in`, `.wipe-in` and a `:has()` on every `li` in the page; Selector stats will show if it matters. A cheaper form is to set `--d` from the hook (it already does) and drop the CSS fallbacks, or keep one rule using `--n` from `sibling-index()` once supported (**unconfirmed support**).
- Custom properties inherit by default, so setting `--d` or `--i` inline on an element invalidates style on its descendants (inference from the spec rule that custom properties inherit; I did not find an engine statement on the cost). `@property` with `inherits: false` stops inheritance ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@property/inherits)), and `--draw` is already registered that way (`motion.css:35`). **Unconfirmed:** that registering `--d` cuts recalc cost in any engine; the MDN page has no performance statement. Registering `--d`, `--i` with `inherits: false` is a low-risk, measurable experiment.
- `--d` is also written once per element and never changed after, so the recalc cost is one-off per mount, not per frame.

### 3.5 Many transitions on cards, cheap elevation

- Only `opacity` and `transform` avoid layout and paint ([web.dev](https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count)). A `box-shadow` transition repaints the element, and with a 20px blur plus an `--shadow-2` stack of four layers (`index.css:12`), the repaint is not trivial on a phone. On touch devices `.lift:hover` is already gated by `(hover: hover) and (pointer: fine)` (`index.css:287`), so phones do not pay this; desktops do.
- Technique: draw the hover shadow once on a `::after` with `position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--shadow-2); opacity: 0; pointer-events: none`, and transition only its `opacity` (and `translate` on the card). The shadow is painted once, then the fade runs on the compositor wherever opacity does (section 3.1). This is the pattern behind the "only `transform` and `opacity`" guidance above; I found no primary source naming the pseudo-element recipe itself.
- Reveal: the reveal rule (`motion.css:21`) lists `box-shadow`, `border-color`, `background-color` transitions on every card for the whole page life. They only run on change, so cost is small; the cost is the long selector list. Splitting reveal (opacity, translate) from hover (a `.lift` class) removes the overlap.
- Cap simultaneous reveals: `reveal.ts` already staggers with `--i` up to 5 and holds cards while data is fetching (`MAX_HOLD_MS`). Keep it.

### 3.6 Background loops

- rAF pauses in background tabs and hidden iframes ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)); rAF fires at display rate (60, 120, 144 Hz), so a cap must be coded ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)). The backdrop does this (30 fps, `engine.ts:3,67`).
- Offscreen pause: `IntersectionObserver` lets code react to visibility without main-thread polling, but the callback runs on the main thread ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)). Not needed for the backdrop (fixed, full viewport). Needed only if a canvas is placed in a scrolling card, such as `heat-layer.tsx`; there it draws on data change, not in a loop, so no loop to pause.
- `OffscreenCanvas` with `transferControlToOffscreen()` and a worker moves canvas drawing off the main thread; Baseline since March 2023 ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)). The backdrop is idle after 2.6 s and capped, so the payoff is small; the intro canvas (`intro.tsx:104`) runs once per session. Not recommended now.
- Intro loop: add a 30 fps cap like the backdrop and cap the pixel ratio. It already ends when the intro ends.
- Rule check: the backdrop wakes on mouse move only (`engine.ts:92-98`), which fits "motion on user action". The infinite pulses in 1 above are the actual breach.

### 3.7 Reduced motion and low power

- `prefers-reduced-motion: reduce` is Baseline widely available since January 2020 and means "removes, reduces, or replaces" motion; replacing a transform with an opacity fade is accepted ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)).
- The repo gates motion with `@media (prefers-reduced-motion: no-preference)` for the app rules and also adds a blanket 0.01 ms override (`index.css:295-297`). Infinite animations survive that override (see summary 1). Skeleton `animate-pulse` comes from Tailwind and sits outside the `no-preference` block.
- `navigator.hardwareConcurrency`: returns logical processors; browsers may report a lower number; Baseline widely available ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/hardwareConcurrency)). `navigator.deviceMemory`: coarse, secure context only, not standardized, not Baseline ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory)). `navigator.connection.saveData`: limited availability, not Baseline ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation/saveData), [WICG Save Data](https://wicg.github.io/savedata/#dfn-savedata)). Safari support for the last two: **unconfirmed** (MDN compatibility tables did not load).
- Recommendation: do not branch on any of these. The only standard user-controlled signal is reduced motion. Low-end phones are better served by the cheap-by-default changes above.

### 3.8 Off-screen content

- `content-visibility: auto` applies layout, style and paint containment, and skips contents that are not relevant to the user while keeping find-in-page, tab order and focus working ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility), [CSS Containment 2](https://www.w3.org/TR/css-contain-2/#containment-paint)). Baseline 2024, newly available (MDN).
- web.dev reports a 7x rendering gain on its demo (232 ms to 30 ms) and expects "50% or more" less rendering cost on long pages with mostly off-screen content ([web.dev](https://web.dev/articles/content-visibility)). These are demo numbers, not this app's.
- Needs `contain-intrinsic-size: auto <estimate>` or the section collapses to 0 height and the scrollbar jumps ([web.dev](https://web.dev/articles/content-visibility)).
- Paint containment clips the element's contents to the overflow clip edge ([CSS Containment 2](https://www.w3.org/TR/css-contain-2/#containment-paint)). The element's own `box-shadow` is not contents: rendered in Chrome, a `content-visibility: auto` box keeps its full `5px 5px 20px -5px` shadow, and an off-screen child still reports its real height to `getBoundingClientRect`. A card nested inside a contained element would lose the part of its shadow outside the parent's padding box; the one-box-level rule means `Block` has none. Also, the `IntersectionObserver` reveal still works since it watches the card elements, but off-screen skipped content has no layout box until near the viewport (check that reveal timing still looks right).
- `contain: layout paint` on each card is the lighter, always-on cousin, with the same clipping trap.

## 4. How to measure

Run on a real mid-range Android phone over USB remote debugging, throttled CPU 4x in DevTools as a stand-in on desktop. Use the same page and the same data each run, and record before and after each change.

1. **Animations track and non-composited reasons.** In Performance, record while triggering the animation. Animations appear on the track named after their property; non-compositing ones carry a red triangle, and the Summary tab lists the compositing failure reasons ([DevTools reference](https://developer.chrome.com/docs/devtools/performance/reference)). Lighthouse has the same "Avoid non-composited animations" audit ([Lighthouse](https://developer.chrome.com/docs/lighthouse/performance/non-composited-animations)). Check: `dot-in`, `wipe-in`, `pop-in`, card hover. Expected result today: `clip-path` and `box-shadow` flagged on Firefox/Safari-class engines; on Chrome, whichever the compositor path covers.
1. **Paint flashing and Layer borders** in the Rendering tab ([DevTools reference](https://developer.chrome.com/docs/devtools/performance/reference)). Open the Team list and a filter panel; chips flash green while `dot-in` runs (expected), and cards should not flash on hover after the pseudo-element change. Layer borders should show no wall of layers after a long reveal (count layers before and after).
1. **Selector stats.** Enable "CSS selector stats" in the Performance capture settings, record a route change, select a Recalculate Style event, sort by Elapsed. Look at the `:nth-child` and `html.rv` selectors, Elapsed and Match Attempts, and "% of slow-path non-matches" ([Chrome docs](https://developer.chrome.com/docs/devtools/performance/selector-stats)). Success: the total Recalculate Style time on route change drops, and none of the `motion.css` selectors is in the top few.
1. **Long Animation Frames.** Chrome and Edge 123+ only ([Chrome docs](https://developer.chrome.com/docs/web-platform/long-animation-frames)). Run in the console:

```js
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    console.log(Math.round(e.duration), Math.round(e.blockingDuration),
      Math.round(e.renderStart - e.startTime), Math.round(e.startTime + e.duration - e.styleAndLayoutStart),
      e.scripts.map((s) => s.sourceFunctionName || s.invoker))
}).observe({ type: 'long-animation-frame', buffered: true })
```

A long animation frame is one with a render update delayed past 50 ms. Read `blockingDuration`, the time from `styleAndLayoutStart` to frame end (style and layout), and the `scripts` list; `use-stagger.ts` callbacks and the reveal `IntersectionObserver` callback should show there if they matter. Target: no frame over 50 ms during route load and during filter-chip changes; fewer frames over 16 ms on the phone. 5. **Idle cost.** Leave a page open for 60 s with the tab visible and no input. Record: the frame rate and CPU in the Performance monitor should be near zero once the backdrop has cooled and no skeleton is on screen. Any steady frames point to an infinite animation (summary 1). Do the same with "Emulate CSS prefers-reduced-motion: reduce" (Rendering tab); the frame rate must also reach zero. 6. **Battery proxy.** On Android, Chrome's `chrome://tracing`-free option is Performance monitor plus the phone's battery stats over 5 minutes of a scripted flow. I have no primary source that gives a number to hit; compare relative before and after only. 7. **Synthetic stress for the stagger.** Mount a team list of 60 chips; record the scripting time in the commit that renders it. `use-stagger.ts` runs `querySelectorAll` and N rAF callbacks; compare with a one-rAF-per-batch variant.

Numbers to read: Recalculate Style and Paint durations per frame (budget 16.7 ms at 60 Hz, tighter on 120 Hz), count of non-composited animations, layer count, LoAF `blockingDuration`, and idle frames per second.

## 5. Unconfirmed

- Exact Chrome milestone and chromestatus entry for composited `clip-path` animations, and whether it is on by default. Only Chromium commits and tracker comments found.
- Milestone for composited `background-color` animations; any Gecko or WebKit status for `background-color` and `border-color`.
- Compositor eligibility of the individual `translate`, `rotate`, `scale` properties in each engine.
- WebKit primary statement that `opacity` and `transform` composite.
- Cost of `Animation.getAnimations()` and of writing `startTime`.
- Any engine statement on the cost of `:has()` plus `:nth-child` as used in `motion.css:16-20`.
- Whether `@property` with `inherits: false` reduces style recalc.
- Safari support for `deviceMemory` and `saveData`.
- Bugzilla 1718701 (Firefox 94 clip-path fallback) was only read from a search snippet.
