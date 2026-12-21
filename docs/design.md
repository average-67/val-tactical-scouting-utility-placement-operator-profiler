# Design system

The app's look in one place: every colour, font, size, space, corner, shadow and motion comes from a token in `frontend/src/styles/index.css` (motion in `motion.css`). The hidden page `/design` shows them all in the current theme; switch the theme there to check the other one.

Direction: calm and analytical, cool and neutral, retro through pixel ornaments (dithered bands, pixel art), never through fonts. Dark and light are equal: every surface, including the header and the sidebar, follows the theme.

## Colour

Palette "Ink": a near-black base, one red for the accent and attack, one ice-blue for defence. The light theme is grey, not white: a cool grey with a lavender cast after Catppuccin Latte, the page darker than the cards. Red text on it is `#ad2533` (`accent-text`), so it passes AA. Components use the role names below, never a hex value.

| Role (token) | Dark | Light | Use |
| -- | -- | -- | -- |
| `background` | `#0e1013` | `#d3d7e0` | the page |
| `card` | `#181b20` | `#dce0e8` | cards, the header |
| `raised` | `#20242a` | `#e6e9ef` | chips, popovers, inputs |
| `border` | `#2e333b` | `#bcc0cc` | 1 px lines |
| `line-strong` | `#3a3f48` | `#acb0be` | hovered or strong lines |
| `foreground` | `#eef0f3` | `#363a4f` | text |
| `muted-foreground` | `#a3aab4` | `#484b63` | secondary text |
| `faint` | `#6d7580` | `#545770` | labels, hints |
| `brand`, `side-1`, `chart-1` | `#ff5a66` | `#c7303f` | accent, selected, attack |
| `side-2`, `chart-2` | `#7fc8d6` | `#1f7f91` | defence |
| `positive` | `#5bd68a` | `#1f6f43` | win |
| `negative` | `#f59896` | `#a8301f` | loss |
| `track` | `#262a31` | `#ccd0da` | the empty part of a bar |
| `ring` | `#7fc8d6` | `#1f7f91` | keyboard focus |
| `hard` | `#000000` | `#acb0be` | the pixel shadow |

Rules:

- Red means the accent or attack, ice-blue means defence; never use them for anything else.
- Chart series go in order `chart-1` to `chart-5`.
- A team badge without a logo takes the team's own colour (`teams.json`), else one of `badge-1` to `badge-10`.
- Text on any surface keeps WCAG AA contrast (4.5:1, 3:1 for 18 px and up).

## Type

Two fonts: JetBrains Mono for headings, labels and numbers (`font-heading`, `font-label`), Inter for sentences (`font-sans`). No Riot font.

| Token | Size | Use |
| -- | -- | -- |
| `text-caption`, `text-label` | 12 px | labels, the `x of n` sample size |
| `text-body` | 14 px | sentences |
| `text-section` | 16 px | card titles |
| `text-kpi`, `text-answer` | 28 px | one headline number |
| `text-page` | 40 px | the page title |

Numbers are tabular. Every number shown to coaches carries its sample (`21 of 41 rounds`).

## Space, corners, borders

- Space on a 4 px grid: 4, 8, 12, 16, 24, 32 (Tailwind steps 1, 2, 3, 4, 6, 8).
- Corners: 12 px on cards (`rounded-lg`), 8 px on chips, inputs and buttons (`rounded-md`, `rounded-chip`), 6 px (`rounded-sm`) and 4 px (`rounded-xs`) on small marks; round only for avatars and dots.
- Borders 1 px, `border` colour.

## Elevation

Layers read as hardware tiles: a 1 px rim of light on top, a 2 px bevel at the bottom edge, a soft drop under.

| Token | Drop | Use |
| -- | -- | -- |
| `shadow-1` (`--shadow-hard`) | small | cards |
| `shadow-2` (`--shadow-float`) | medium | popovers, a lifted card |
| `shadow-3` | large | dialogs |

A clickable card (`.lift`) rises 2 px with `shadow-2` on hover and presses 1 px in on click.

## Motion

- Durations: `--dur-fast` 120 ms (hover, colour), `--dur` 200 ms (chips, menus, bars), `--dur-slow` 400 ms (page and card entrances).
- One easing: `--ease`, an ease-out curve. Pixel effects step (`steps()`), they do not glide.
- Under `prefers-reduced-motion: reduce` everything is still.
- Background waves and snow are slow by default and each has an on/off switch in the sidebar footer.

## Not settled yet

Header, filters, background, logo and app name come next, each as its own change on these tokens.
