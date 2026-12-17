______________________________________________________________________

## description: Enforces human-like copywriting and clean, non-AI UI design standards across all text, code comments, and frontend components. alwaysApply: true

# Writing & UI Design Standards

## 1. Anti-AI Copywriting & Text Rules

Avoid all lexical, structural, and punctuation patterns strongly associated with LLM-generated text across UI copy, documentation, comments, and commit messages.

- **Punctuation:** NEVER use em-dashes (`—`) or en-dashes (`–`) for parenthetical breaks or emphasis. Use standard commas, parentheses, colons, or split into two separate sentences.
- **Banned Vocabulary:** Do not use inflated, overused AI filler words. Specifically avoid: *delve, tapestry, testament, underscores, pivotal, seamless, seamlessly, elevate, foster, harness, landscape (metaphorical), realm, vibrant, intricate, crucial, embark, beacon, symphony, robust, cutting-edge, game-changer, unlock, unleash*.
- **Banned Phrasing & Sentence Structures:**
  - Avoid "Not just X, but Y" or "It's not about X; it's about Y" constructions.
  - Avoid starting sentences with participle phrases like "By leveraging...", "Ensuring that...", or "Streamlining the...".
  - Avoid hollow summary conclusions ("In summary," "Ultimately," "Overall,").
- **Tone & Clarity:** Write directly and plainly. Use active voice, concrete nouns, and short sentences. State what the code or feature does without marketing hype.
- **Check:** in the VAL frontend, `npm run lint:copy` (Vale, style in `frontend/.vale/Humanizer/`) enforces the words, dashes and sentence shapes above in UI strings, and CI runs it.

## 2. Anti-AI UI & Frontend Design Rules

Avoid generic "AI SaaS" aesthetic tropes. Favor clean, intentional, functional interfaces over decorative clutter.

- **No Gradients:** Do not use CSS linear, radial, or conic gradients (`bg-gradient-*`, `linear-gradient()`, etc.) for backgrounds, buttons, cards, or text fills. Use flat, solid colors or subtle, crisp `1px` borders to define surfaces.
- **No Glowing or Floating Effects:** Avoid colored drop-shadows, neon glows (`shadow-indigo-500/50`), glassmorphism (`backdrop-blur`), and floating ambient background blobs. Use flat surfaces or minimal, neutral elevation shadows (`shadow-sm`) only where strictly needed for z-index hierarchy (e.g., dropdowns, modals).
- **Color Palette:** Do not default to purple/indigo/violet primary accents or dark-mode neon-on-slate aesthetics. Stick to high-contrast, neutral palettes (e.g., pure white/off-white backgrounds, dark charcoal text, and a single restrained, functional accent color).
- **Typography & Layout:**
  - Do not use gradient text (`bg-clip-text text-transparent`) for hero headings.
  - Avoid generic 3-column "bento grid" feature cards with centered glowing icons at the top.
  - Prioritize dense, readable typography, clear alignment, generous whitespace, and standard system/grotesque fonts over decorative styling.
- **Iconography:** Use minimal, consistent stroke icons (e.g., Lucide) at small, functional sizes (`16px`–`20px`). Never wrap icons in colorful, translucent circular or rounded-square gradient badges.

## 3. 30 Anti-AI Website Fixes (Audit, Edits & Verification)

### Task

Remove templated design patterns from the website. If context is missing, clarify what is being offered, who the visitor is, what action is expected from them, and what brand assets already exist.

### Audit & Fixes (All 30 Checks)

Audit all 30 items below, cite each item by number where an issue is found, and state how to fix it. Propose one cohesive palette, typography system, and layout tailored to the product. If a pattern is justified by the task or brand, explain why. Note anything that cannot be verified from the available materials.

1. **Harsh Gradients:** Replace harsh transitions with a solid color or a product photo. Keep a gradient only where it helps highlight what matters most.
1. **Lucide Icons:** Remove icons that duplicate text labels. For remaining icons, align size and stroke weight. Give buttons without text clear screen-reader labels.
1. **Pure White Background:** Check whether pure white fits the brand. If blocks blend together, separate the page background and block surfaces using close shades.
1. **Rainbow Colors:** Assign dedicated colors for background, text, accent, and states. One color should mean one thing across the entire site.
1. **Shadows on Everything:** Remove shadows from static blocks. Separate them with spacing and borders, and use shadows for menus and overlays above the page.
1. **Three Cards in a Row:** Highlight the most important benefit by size or position. Show the rest as a list or compact blocks. Keep equal cards only for equally important items.
1. **Emojis:** Remove emojis from navigation and buttons where they make the action harder to understand. Use labels or icons with clear meaning.
1. **Liquid Glass:** Give menus and panels a solid background if the backdrop hurts readability. Check text over the lightest and darkest parts of the background.
1. **Long Dashes:** Cut overloaded sentences and split them into short phrases. Keep dashes where they are needed by meaning and grammar rules.
1. **Inter, Geist, Space Grotesk:** Pick a font with good character/Cyrillic support suited to the brand's character. If the current font fits, tune heading size, spacing, and weight.
1. **Side Accent Stripe:** If a colored stripe on the left is purely decorative, remove it. For an important block, use a heading, spacing, or a separate surface.
1. **Fake Testimonials:** Remove fabricated reviews. Show real ones with the author's permission. If there are none yet, demonstrate the product or show a verified case study.
1. **Bento Grid:** Put important content in large cells. If all blocks have the same meaning, group them into a regular list. Check the order on mobile.
1. **Terminal Window:** Keep a terminal window where the user actually works with commands. In other cases, show a real interface or output.
1. **"This Is Not X, It's Y" Formula:** Rewrite headlines directly. Name the product, who it is for, and what outcome the user gets. Back up the promise with a fact or example.
1. **Checkmark Lists:** Remove repeated checkmarks where they do not mark anything. Rewrite generic promises using concrete features, conditions, or examples.
1. **Three Pricing Tiers:** Show real prices and terms. If there is only one plan, one block is enough. For multiple plans, put differences into a comparison.
1. **No Live Demo:** Show one real scenario from action to result. Use a demo version, a short screen recording, or a sequence of screenshots.
1. **Rounded Corners:** Define two or three border radii and assign them by element type. Keep corner radius consistent across components with the same role.
1. **Purple on Black:** Take the accent from brand materials or the product itself. Check that links, buttons, and text are readable on a dark background.
1. **No Skeletons:** Add loading placeholders where loading is noticeable and block shape is known in advance. Reserve space. Plan empty and error states.
1. **Blurred Blobs:** Remove decorative blobs that pull focus. Free up space for a photo, interface, or headline.
1. **Dot Grid:** Remove the dot grid from section backgrounds where it hurts readability. Keep it where it explains structure, such as in a diagram editor.
1. **Sparkle Icons:** Remove sparkles from headings and buttons. If an icon represents an AI feature, label what it actually does.
1. **Moving Arrows:** Remove looped motion next to a button. Name the action with a verb, such as "Open demo." Keep a static arrow if it helps show navigation or transition.
1. **Missing Terms / Offer:** If public offer or contract terms apply to the site, request approved text. Link it on the required pages, and check the footer link and checkout flow.
1. **Missing Data Privacy Policy:** Check forms and data collection services. Request an approved policy, add links, and implement consent where required for the project.
1. **Hover on Everything:** Keep hover feedback on interactive elements. Add visible keyboard focus. On mobile, all actions must work via tap.
1. **Neon:** Remove glow from text and buttons if it blurs edges. Keep one clear accent for emphasis.
1. **Dull Pastel:** Increase contrast of text and buttons. Pick one distinct shade from the brand palette and use pastel as a background or secondary surface.

### Applying Edits

When project files are available and edits are requested, apply them directly in code. Preserve working forms, page URLs, analytics, and required SEO data. When reviewing a link or screenshots, provide a list of edits mapped to specific sections/blocks. Pull testimonials, pricing, and legal copy from provided materials; if missing, list what to request.

### Verification Checklist

Inspect the site at `375px`, `768px`, and `1440px` widths. Check whether it is clear from the first screen what the site is and where to click. Verify contrast, keyboard navigation, loading behavior, forms, and links. At the end, list what was fixed and what could be verified.

## 4. Mobile First (Phones Are a Target)

Every page and component must work on a phone at 320px to 430px wide, not only on desktop.

- **Base style is the phone:** write Tailwind classes for the smallest screen first, then scale up with `sm:`, `md:`, `lg:`. Never build desktop first and patch phones afterwards.
- **No horizontal page scroll** at 320px or 375px. Give flex and grid children `min-w-0` so long names and numbers wrap or truncate.
- **Tap targets:** at least 44 by 44px of tappable area. Grow the area with padding; icons stay at 16px to 20px.
- **No hover-only actions:** anything shown on hover must also be reachable by tap and by keyboard.
- **Wide tables:** turn rows into stacked cards on phones, or wrap the table in an `overflow-x-auto` container with the first column sticky. The page itself never scrolls sideways.
- **Charts:** wrap Recharts charts in `ResponsiveContainer`, give them a fixed height, and show fewer ticks and labels on phones.
- **Inputs:** font size 16px or larger so iOS does not zoom on focus.
- **Viewport:** keep `<meta name="viewport" content="width=device-width,initial-scale=1">`. Respect safe areas (`env(safe-area-inset-*)`) for fixed bars.
- **Check at 375px, 768px and 1440px** before calling UI work done (same widths as the verification checklist above).

## 5. Motion Rules (No Scroll-Driven Pages)

Motion explains a change. It never decorates and it never depends on scrolling.

- **Banned: scroll-based animation.** No parallax, no reveal-on-scroll, no scroll-jacking, no pinned or sticky storytelling sections, no scroll-linked progress or timelines, no long pages that exist to play animations while the user scrolls.
- **Content is visible on load.** Nothing waits for the user to scroll into view before it appears.
- **Allowed triggers:** a user action (tap, click, key, toggle, filter change, open, close) or a data change (new value loads, a row updates, a panel switches).
- **Patterns the reviewer greps for and rejects in UI code:** `useScroll`, `scrollYProgress`, `whileInView`, `useInView`, `animation-timeline`, `view-timeline`, `scroll-timeline`, `parallax`, and any `IntersectionObserver` used to start an animation. An `IntersectionObserver` for lazy loading data or images is fine.
- **No looped or attention-seeking motion:** no pulse, shake, bounce or celebration loops (see item 25). Exceptions, only while work is running: a spinner, a progress bar, and Tailwind `animate-pulse` on skeleton blocks (with `motion-reduce:animate-none`).
- **Properties:** movement uses `transform` and `opacity` only. Color changes on hover and focus may transition (`transition-colors` at `--dur-fast`); never animate layout properties such as width, height, top or margin. Keep UI motion between 100ms and 300ms, and under 400ms for panels and page changes.
- **Reduced motion:** wrap the app in `<MotionConfig reducedMotion="user">` and use Tailwind `motion-safe:` and `motion-reduce:` for CSS transitions. Under reduced motion, use an instant change or a plain opacity fade.
- **Library:** use `motion` (import from `motion/react`) that is already installed. Do not add GSAP, Lottie or another animation library.
- **Loading states:** no gradient shimmer and no blur-up images. Use flat skeleton blocks; `animate-pulse` is allowed on them while data loads and nowhere else.
