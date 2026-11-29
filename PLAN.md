# PLAN.md

Tracked follow-up work for the Color Scale Generator. See
[CLAUDE.md](./CLAUDE.md) for architecture and conventions. Read the relevant
item before starting it; mark items done here as they ship.

---

## Open items

### 2. Expand e2e / unit coverage

**Status:** in progress · **Type:** `test`

Two suites now: [tests/smoke.spec.ts](./tests/smoke.spec.ts) in Playwright
(the single page carries every section, the sticky nav jumps without touching
the hash, the shared viewport drives type + space live in the export, Google
Fonts load, foundations tint each mode independently, the Figma-ready token
files are one per mode, no horizontal scroll at any breakpoint, and legacy
per-tool links redirect with their state), and [tests/unit/](./tests/unit/)
on Node's built-in runner for the engines. Still wanted:

- [ ] Deeper color-tool specs: add/remove a scale, contrast tiers labeled
      correctly, format + color-format switching changes the snippet, copy
      (text export + SVG copy).
- [ ] Type-tool specs: changing ratio/viewport/size updates the clamps; steps
      up/down change the count.
- [ ] Component-level coverage: the sections are still only reached through
      the browser suite (state ownership in `DesignSystemApp`, the restore
      banner, `useHashSync`'s write-on-change gate).
- [x] Unit coverage of the engines — `colorUtils` (ramp endpoints, near-white
      distinctness, contrast tiers at 3.1 / 4.5 / 7, hex↔RGB round trips,
      slug de-duping, palette codec), `typeScale` (clamp matches Utopia,
      ratio stepping, viewport interpolation, config codec), `spaceScale`
      (4/8pt ramp, grid column math, rounding), `foundations` (per-mode
      tints, the 1.8x dark boost, the 8/9/10-part hash matrix, the paste
      SVG), and `systemExport` (per-mode files, px/s/font conversions,
      dropped unsupported types, prefix nesting, hash round-trips).
- [x] Remove or ignore the `tests-examples/` demo so it isn't mistaken for real tests.
- [x] `npm test` passes (unit + e2e), and CI runs both plus `tsc --noEmit`.

### 3. Generate a palette from an image

**Status:** not started · **Type:** `feature`

Let designers seed scales from an uploaded image instead of picking hex by hand.
Decided approach: **extract the top N dominant colors**, each becoming one base
color (a `500`), auto-named via `colorUtils.nameFromHex`.

- [ ] Image upload / drag-and-drop control in the color selection section.
- [ ] Sample pixels onto a `<canvas>` and quantize to N dominant colors
      (hand-rolled — e.g. median-cut or coarse bucketing — no new dependency
      unless justified first; keep it in `colorUtils`).
- [ ] A control for how many colors to extract (N).
- [ ] Each extracted color becomes a new scale (base + auto-name); de-dupe
      against existing scales.
- [ ] Process the image client-side only — never upload it anywhere.
- [ ] Tests: extraction returns N valid hex colors; scales are created and named.

### 4. Clarity, customization & Figma depth (review 2026-11)

**Status:** phases 0 (#60), 1 (#62, #63), 2 (#64, #65), and 3 (#66,
#67, #69) shipped ·
**Type:** `fix` / `style` / `feature`

Main use case: set up a website's design system here, import it into Figma
as variables with the right modes (light/dark, mobile/desktop), and drop the
CSS + Markdown style guide into the codebase. User feedback: people don't
know what some controls do (Space "base size" of *what*? why set it at min
*and* max?), the copy is long and goes unread, the export is too much, the
look is over the top, and the bottom bar could do more.

**Decisions (2026-11-27):**

- **Semantic color roles: dropped (2026-11-28)** — "it's hard to decide
  all of this upfront on a project". No role layer (background, surface,
  text, primary…): the palette is the scales, dark mode stays the mirrored
  ramp (50↔900), and a new page still starts on one blue scale. (The
  2026-11-27 call was yes — user-defined roles with presets, each picking
  a shade per mode, dark mode moving into them — reversed before any of it
  was built; with it went the role-pair contrast check.)
- **Body font can change.** Prose moves off Ubuntu Mono; mono stays for
  values (hex, px, code).
- **Site theme stays OS-decided.** No in-app light/dark toggle.
- **Figma: native importer only** (no Tokens Studio format). Target Figma's
  own `$extensions` (`com.figma.*`). Figma's import prompt shows files named
  `Colors-Light.json` / `Colors-Dark.json` dropped into a new collection
  (one mode per file) — adopt `<Collection>-<Mode>.json` naming, and confirm
  the resulting mode name with one real import before building on it.
- **Tailwind export dropped (2026-11-28).** CSS and the Markdown guide are
  the code exports; the Tailwind 4 `@theme` file and its emitters are gone.
- **Motion dropped (2026-11-28)** — "doesn't do much good at this moment".
  Durations and easings are gone from the page, the CSS, the tokens (Base
  is radii + borders), and the Figma paste (shadows only). Old links and
  autosaves with durations still decode. In git history if it returns.
- **Font picking dropped (2026-11-28)** — "not helpful at the moment". Gone
  from the page and from every export (no `--font-*`, no `@import`, no
  `fontFamily` tokens); old links/autosaves with stacks still open. In git
  history (`feature/clarity-copy`) if it returns.
- **Defaults follow Material 3 (2026-11-28)** — "match industry standard
  … Google's Material 3 … the standard 4px system". Mobile is Material's
  values (16px body; spacing 4–96px on its 4px grid; corners 4 8 12 16 28);
  desktop grows to a 20px body and twice the spacing (8–192px, still on the
  grid). Format 3 links carry them; format 2 links still open with the old
  defaults they were written against. Then (2026-11-29) "mobile unit
  should by default be 8px … same with the mobile gutter": mobile spacing
  is 2–48px and the mobile gutter 8px, desktop unchanged.
- **Fluid on/off dropped (2026-11-28)** — "the whole point of this system
  is to show how the system scales from mobile to desktop". Type and space
  always have a mobile and a desktop value, and always export as the
  Responsive collection's two modes. A toggle that made either one fixed
  (one value, exported to Base) was built on `feature/fluid-toggle` and
  not merged.

#### Phase 0 — bugs (shipped in #60, `fix/foundations-export-bugs`)

- [x] Shadow picker: the black square beside it read as a current-color
      readout that never changed. Replaced by a hex field (shared
      `HexInput`); no black preset (even labeled, it still read as the
      readout).
- [x] Foundations "Export" link replaced the state hash with `#export`.
- [x] `Field` focus ring `blue-500` → `blue-600` (3:1 on cream).
- [x] Tailwind export: `@custom-variant dark` so `dark:` follows `.dark`.
- [x] Code formats download as `.css` / `.md`, not `.txt`.
- [x] `E2E_PORT` for when another project holds 4321.

#### Phase 1 — clarity pass (`style`)

- [x] Heading hierarchy: h2 and h3 currently share one class (900 condensed
      caps at step-2). h3 → sentence case, smaller. (`SectionHeading` /
      `SubHeading`; h1 also moved a step above h2.)
- [x] Drop the emoji headings (13, with repeats and odd picks — 🔭 for the
      grid); use the nav's monochrome icons on h2 only.
- [x] Body copy in a sans; mono only for values. Drop `text-wrap: balance`
      from `body` (keep it for headings). (System UI stack.)
- [x] Flatten card-in-card nesting; spacing and dividers instead.
- [x] Three button variants (primary / secondary / ghost) with quieter
      hovers than the current invert-to-black. (`buttonClass`, plus
      selected / success / danger / terminal states.)
- [x] Copy: one-sentence section intros; explanations move to one-line
      helper text at the field; deeper "why" behind an info popover.
      (`Field`'s `hint`; a `MoreInfo` disclosure rather than a floating
      popover — native, accessible, no positioning. Mobile/Desktop replaces
      min/max everywhere it's shown.)
- [x] Space & Grid relabel: "Space unit · mobile / desktop" with helper text
      (the `s` step; every size is a multiple); a "× s" multiplier column;
      intro says mobile/desktop become Figma modes. Pairs explained in one
      line ("grows from one size on mobile to the next on desktop").
- [x] Previews (space, radii, motion) in the user's own primary color, not
      the site blue. (The first scale's base color. Reversed in the sixth
      review round: they draw in the site's accent yellow, outlined.)
- [x] Elevation: palette swatches move into a "Pick from palette" popover;
      larger preview cards so a tint is actually visible at 8–25% alpha.
      (A per-mode disclosure, folded by default.)
- [x] Follow-up: secondary text in `black-300` (table headers, px readouts,
      units) is AA, not the AAA the chrome targets. (The last three — the
      field units and the type preview's step labels and readouts — are
      `black-400`, already pinned on the page card and the preview canvas;
      theme.test.ts now fails on any lighter ink step used as text.)
- [x] Copy/Download buttons stand out from the terminal in dark mode.

#### Phase 2 — export + global bar (`feature`)

- [x] Export by destination: **For Figma** (one card per collection with its
      modes, Download all, Copy shadows & easings, collapsed 3-step how-to;
      no JSON preview) and **For code** (CSS / Tailwind / Markdown segmented,
      color format under Options, short preview with Show all). (Color
      values sits beside the format radios rather than under an Options
      fold, since the prefix moved up and it's the only option left; the
      prefix is shared by both halves until the Settings popover takes it.)
- [x] One `.zip` with a folder per collection (hand-rolled store-only zip,
      no dependency); mode names Light/Dark and Mobile/Desktop (or the
      viewport widths) instead of `min`/`max`. (Collections Color /
      Responsive / Base; files `<Collection>-<Mode>.json`; Base's one mode
      is Default.)
- [ ] Confirm with one real Figma import that a dropped
      `Color-Light.json` becomes a mode named Light (not `Color-Light`);
      if not, rename the files to match.
- [x] Bottom bar becomes the global strip: undo/redo, saved indicator,
      Settings popover (prefix + viewport range — both global, both
      currently misplaced), Share link (moves out of the Color header),
      Export button. Vision (CVD) moves into a drawer; an active simulation
      shows a dismissible chip in the bar. Fix the bar inverting to cream in
      dark mode as part of the rebuild. (`GlobalBar`, portaled from the
      island to a host outside `<main>`; Vision and Settings are native
      popovers; static `bar-*` tokens. The page keeps a "Screen widths"
      line and the export a prefix line, each with a Change button that
      opens Settings, so moving them didn't hide them.)
- [x] Undo/redo over `DesignSystemApp`'s snapshot; confirm or undo for
      Reset palette / Remove. (Undo, with a bar notice: "Removed blue".
      Edits within 600ms are one step; a shared link is the starting
      point, not a step.)
- [x] Follow-up: the prefix isn't saved anywhere (not in the hash, not
      autosaved), so it's lost on reload. (Format 2's `prefix` field, in
      the link and the autosave; it's part of the undoable snapshot too.)
- [x] Review round (2026-11-28): "inputs are different sizes", "the export
      can be simpler", "the top and bottom nav have similar buttons".
      Every control is 32px or 36px with one label size; the export is a
      list of files (Figma .zip, shadows & easings, CSS, Tailwind, style
      guide), each with its own actions and an opt-in preview, with no
      format picker, per-mode buttons, or cards; color values joined the
      prefix in Settings; the nav became tabs and the bar lost Export.
- [x] Second review round (2026-11-28): "components feel horsey, they
      take up so much space", "the type scale and preview should be
      viewable at the same time", "Settings doesn't make sense — its items
      could be in the bottom bar", "everything is full width, which makes
      it repetitive and hard to tell the sections apart", "drop Tailwind",
      "motion doesn't do much good". Tools now lay out controls beside a
      preview canvas (`SplitLayout`), with compact fields; the screen
      widths and prefix are labelled fields in the bar and Settings is
      gone; the CSS color values moved into the CSS row; the grid gained a
      column diagram; Tailwind and Motion are dropped (see Decisions).
- [x] Third review round (2026-11-28): "very large spacing blocks push
      content down", "contrast combos shouldn't be in a scrolling card",
      "make the top bar's styles match the bottom", "replace the icons with
      numbers", "the columns should align at the top with the heading",
      "the how-it-works text is long and rambling", "the grid columns don't
      look like columns; show the gutter; mobile and desktop shouldn't be
      the same width". Sections are `mt-l pt-l` and the intro `mb-m`; the
      contrast results sit on the page; the nav wears the bar's dark strip;
      sections are numbered steps 1–5 (`utils/sections`); each rail starts
      with its heading and intro; the type/space disclosures are gone; the
      grid diagram is drawn to one scale with tall columns, hatched
      gutters, and a key.
- [x] Fourth review round (2026-11-28): "the light and dark settings should
      be in the card, not in the rail", "the numbers in the section
      headings aren't centered in the circles". Each elevation mode is one
      group in the card (its shadow color over its panel; the rail keeps
      the intensity); the step digits are trimmed to their cap height
      (`trim-to-caps`) with no letter-spacing, measured centered within
      0.4px in Chromium, Firefox, and WebKit.
- [x] Fifth review round (2026-11-28): "there's no way the content width
      can be 1456 with a 32 gutter and the max width is 1440 — there should
      be a math check". `Field` now commits only values within its min/max
      that pass a section's `check`, and says why otherwise; the grid
      refuses a container wider than the desktop screen and gutters or
      columns with no room left; the bar refuses a mobile width at or past
      desktop. The grid math never draws a container wider than its screen.
- [x] Sixth review round (2026-11-28): "the site's accent is yellow, what
      if we keep it", "rename foundations to details, and make them all
      optional", "I shouldn't be allowed to break border widths or any of
      these steps", "elevation should let me change the bg and fg". The
      previews draw in the accent, outlined; the section is Details, each
      part with an Include switch that drops it from every export; a ladder
      refuses an out-of-order multiple or a stop under its floor (1px, a
      0.5px hairline for borders) and Add smaller stops there; each
      elevation preview draws on a background and a text color picked from
      the palette ("that's the whole point"), one shade each for both
      modes, mirrored in dark as the CSS has it; short number fields drop
      their spin buttons, which clipped 0.25 to "0.2".
- [x] Seventh review round (2026-11-29): "the defaults are bad, and the
      drop down that lists all colors takes up too much space and looks
      overwhelming". The elevation preview starts on the palette's most
      neutral scale (its 50 behind, its 900 as text) rather than the
      first, which is usually the brand color; every elevation color
      (background, text, each shadow) opens one compact grid floating
      over the preview, a row per scale, closed by a pick, Esc, or a click
      away, with the shadow's custom hex under the swatches.
- [x] Eighth review round (2026-11-29): "light and dark should be able to
      have different bg and fg", "why are the cards the same color of the
      bg? That should be fg", "text color should auto adapt", "mobile unit
      should by default be 8px … same with the mobile gutter". Each mode
      picks its own background and foreground (the cards), on the neutral
      scale until picked (light 100/50, dark 900/800); the cards' numbers
      take black or white as the palette swatches do; the mobile space
      unit and gutter are 8px.
- [ ] A full visual pass over the page — needs screenshots of every
      section in both schemes first (ask before taking any).

#### Phase 3 — customizable ladders (`feature`)

- [x] One shared ladder editor (name + multiplier/value rows; add, remove,
      rename; presets) used by space sizes, radii (more stops), and
      borders. Each ladder is a new format-2 field (absent → the preset).
      (`LadderEditor`, as the canvas table itself; `utils/ladder`.
      Fields `space-sizes`, `radii`, `borders`; the "How many sizes" count
      is gone, and `border-sizes` reads only. Radii keep fixed `none` and
      `full` ends. Stops are added at the ends, keeping the ladder's step
      and naming; there's no insert in the middle yet.)
- [x] Space pairs: auto one-up pairs as a toggle, plus custom pairs
      (from → to). (`oneUpPairs` and `customPairs` on `SpaceConfig`, link
      fields `one-up-pairs` and `pairs`. Custom pairs follow a renamed
      size and go with a removed one; a size can't take a pair's name, or
      a pair a size's.)
- [x] Versioned hash/autosave encodings; every legacy link still decodes.
      (`utils/systemLink`: format 2 is `v=2` + named fields, defaults
      omitted, each validated on its own; the link and the autosave are one
      string under one key. No `v` → the old positional segments and
      per-section autosave keys, still read. The old encoders, and the
      grid's unused `columnMax`, are gone.)

#### Phase 4 — Figma depth + the style guide (`feature`)

Roles were planned first here and dropped (see Decisions).

- [ ] Figma: a Primitives collection (no modes, each shade once) that the
      Color collection's Light and Dark modes alias via
      `com.figma.aliasData`, Dark pointing at the mirrored shade.
- [ ] Scopes per token type (font size, gap/padding, corner radius, stroke,
      fills) and `codeSyntax` WEB = the exported CSS variable, so Dev Mode
      shows exactly what the CSS ships. Verify both with one test import.
- [x] Markdown style guide documents the whole system (type, space +
      pairs, grid, radii, borders, elevation, usage snippets), not just
      color. (Each engine writes its section — `typeMarkdown`,
      `spaceMarkdown`, `gridMarkdown`, `foundationsMarkdown`, and
      `paletteMarkdown` with a Variable column — and `systemMarkdown`
      closes with a card example in the system's own names. It takes the
      prefix now.)
- [ ] Type: line-height per step (`--text-*--line-height` in TW4) and
      optional step names (`body`, `h1`…).

---

## Feature roadmap

Remaining quick wins (low effort, daily value). Earlier tiers (SCSS /
cross-platform exports, swatch files, APCA, suggest-a-passing-shade) were
dropped from scope.

- **Duplicate a scale** — clone a scale (same color/name, new id) after it.
- **Pin the input as a chosen shade** (e.g. "this hex is my 600") instead of
  always forcing it to 500; optional ramp-curve tuning.
- **Curate which shades export** (systems rarely ship all 10).

---

## Improvement backlog (audited 2026-07)

**Status: SHIPPED** (branch `feature/foundations-suite`, 2026-07-19) — every
item below (A/B/C/D/E, in the suggested order) landed in that one branch; see
the Done entry at the top of the Done section for the summary. The original
backlog is kept below as the design rationale.

Goal: make the suite a **one-stop shop for design-system foundations** — a team
should be able to leave with every foundational token layer, not just color /
type / space. Grouped by theme; suggested order at the end.

### A. New foundations: the missing token layers

**Type:** `feature` — the core of the one-stop-shop vision.

One new **`/foundations`** route (one nav item, not five) with a section per
token layer, mirroring the existing pattern: an island owning one config,
`utils/foundations.ts` as the engine, live preview per section, the standard
CSS / Tailwind 4 / DTCG export block, and `#f=` URL-hash sync.

- [ ] **Corner radii** — a small ramp (`none / sm / md / lg / xl / full`) from
      a base value + multiplier curve. Preview as rounded squares. DTCG
      `dimension` tokens; `--radius-*` in CSS/Tailwind.
- [ ] **Border widths** — hairline / 1 / 2 / 4 style ladder. Preview as ruled
      lines. DTCG `dimension`; `--border-*`.
- [ ] **Elevation / shadows** — a 5–6 level ramp of layered `box-shadow`s
      (each level = 2 stacked shadows: ambient + key), with a **dark-mode
      variant** (shadows read differently on dark surfaces — usually higher
      opacity). Preview as floating cards. DTCG `shadow` type (it supports an
      array of shadow objects); `--elevation-*`.
- [ ] **Font families** — pick a heading + body + mono stack (curated
      system-stack presets plus a free-text field), with fallbacks. Preview
      renders the stacks. DTCG `fontFamily` tokens; `--font-*`. Optionally
      font-weight tokens (`fontWeight`) alongside.
- [ ] **Motion** — duration ramp (fast/base/slow) + named easings
      (standard/decelerate/accelerate as `cubic-bezier`). Preview as a
      replayable animation per easing. DTCG `duration` + `cubicBezier`.
- [ ] Each section ships with smoke coverage like the existing tools.

Radii, borders, and elevation are the highest-value/lowest-effort trio — they
can ship first and the page can grow section by section.

### B. Unified "whole system" export

**Type:** `feature` — the capstone; depends on A.

- [ ] A single **Export design system** action that merges all tools' current
      configs into one DTCG file (and one CSS/Tailwind block): `color`,
      `font-size`, `space`, `grid`, `radius`, `border`, `elevation`, `font`,
      `motion`.
- [ ] Requires a **consistent mode strategy** first: color exports top-level
      `light`/`dark`, type/space export `min`/`max`. A merged file needs a
      deliberate shape (e.g. modes only where they exist:
      `{ light, dark, min, max, static }` or per-group modes). Decide before
      building; document in CLAUDE.md.
- [ ] Reading configs across pages: each tool's config already serializes to a
      hash — a shared `localStorage` key per tool (the color tool already
      writes one) lets the export read the latest state of every tool.

### C. Code improvements

**Type:** `refactor` — do C1 *before* building A, or the duplication triples.

- [ ] **C1. Shared `ExportBlock` component.** `CodeBlock`, `TypeScale`, and
      `SpaceScale` each hand-roll the same format selector + Prism `<pre>` +
      Copy Code + Download .txt block (three near-identical copies today; a
      fourth tool would make four). Extract one component taking
      `{ formats, code, language, filename }`.
- [ ] **C2. Shared `useHashConfig` hook.** The mount-read → `hydrated` ref →
      `replaceState` live-sync pattern is duplicated in `App`, `TypeScale`,
      and `SpaceScale`. One hook taking `{ prefix, encode, decode }`.
- [ ] **C3. Shared `useCopied` hook** for the copy-button state + 2s reset
      timer (repeated ~6 times across components).
- [ ] **C4. Scope Prism highlighting.** `Prism.highlightAll()` re-highlights
      the whole page on every config keystroke; use `highlightElement` on the
      one `<code>` node.
- [ ] **C5. Tokenize stray hexes.** `#A51D1D`/`#FDF4F4` (App remove button),
      `#F4F5F9` (App buttons), `#2d2d2d` (all three export blocks),
      `#5799DB` (Type/Space previews) violate the repo's own use-`@theme`
      rule — add tokens (`red-*`, `code-bg`, `blue-500`) and use them.
- [ ] **C6. Fix the `black-*` ramp in global.css.** `black-600`–`900` are all
      ~1% lightness (visually identical); blue only has `blue-50`. Regenerate
      the app's own ramps with the app (dogfood) and fill the gaps.
- [ ] **C7. Rename the `ColorScale` component.** It collides with the
      `ColorScale` type from `colorUtils` (imported as `ColorScale2` in App) —
      rename the component to `ShadeRamp`.
- [ ] Existing open item 1 (delete dead `ContrastLevel.tsx`) folds in here.

### D. UX improvements

**Type:** `feature`/`fix`.

- [ ] **D1. Offer to restore the autosave.** `localStorage` is written on
      every edit but never read back — on load with no URL hash, show a small
      "Restore your last palette?" affordance instead of silently discarding
      it (keep URL-wins behavior).
- [ ] **D2. Announce copy confirmations.** The Copied!/Link copied! feedback
      is a visual text swap only; add `aria-live='polite'` so screen readers
      hear it. Applies to every copy/download button.
- [ ] **D3. Variable-prefix control.** Teams rarely ship `--blue-500` as-is;
      an optional prefix input (e.g. `brand`) applied across CSS/Tailwind/
      DTCG exports on all tools.
- [ ] **D4. px/rem display toggle** on the Type and Space tables (values show
      rem; designers think in px at the anchors — show both or toggle).
- [ ] **D5. In-page section nav.** The color page is long (scales → contrast
      → export); small sticky anchor links (or scroll-margin'd headings)
      would help all three tools.

### E. Layout & design

**Type:** `style`.

- [ ] **E1. Dark mode for the site itself.** The tool *exports* dark mode but
      doesn't have one — with the cream/black/yellow tokens in `@theme`, a
      `prefers-color-scheme` variant is mostly token remapping. High
      credibility win for a design-system tool. (CVD filters must still apply.)
- [ ] **E2. Per-tool OG images + titles.** All routes share the color tool's
      `og-image.png`; give Type, Space (and Foundations) their own cards.
- [ ] **E3. Fluid body size.** `body { font-size: 18px }` is fixed while
      everything else uses `text-step-*`; use `--text-step-0`.

### Suggested order

1. **C1–C3** (shared export block + hooks) — pays for itself immediately.
2. **A** radii + borders + elevation (first `/foundations` slice), then fonts
   + motion.
3. **B** unified export once A's layers exist.
4. **D/E** interleaved as small PRs (D1/D2/E3 are quick wins; E1 is a bigger
   style pass).

---

## Done

- **Single-page consolidation** (branch `feature/foundations-suite`, same
  PR). The whole suite now lives on `/` as one React island
  (`DesignSystemApp` owns all state; the old islands became controlled
  section components — `ColorSection`/`TypeSection`/`SpaceSection`/
  `FoundationsSection`/`ExportSection`). The nav is sticky and jumps to
  sections via JS `scrollIntoView` (never `#hash` — the hash carries state)
  with an IntersectionObserver current-section highlight. ONE viewport range
  control drives type + space + grid (anchors written together; unified on
  load, type's winning). The state serializes to one combined hash
  (`#p=…&t=…&s=…&f=…`, default segments omitted; legacy single-prefix links
  parse as one-segment hashes) and autosaves under the existing four keys
  (`useAutosave`); the restore banner now offers the whole system. Elevation
  shadow color is pickable from EVERY shade of the live palette. Fonts moved
  to the top of the Type section (choose before sizing; the preview renders
  in the chosen heading stack) and grew a curated **Google Fonts** list
  (loaded via `<link>` for preview, hoisted `@import` in CSS/Tailwind
  exports) plus a **custom stylesheet URL** for self-hosted fonts
  (`fontCssUrl`, fourth pipe segment in `t=`; 3-part legacy still decodes).
  The Export section consumes live state (no localStorage indirection). Old
  routes are redirect stubs (`/?go=<section>` + hash) keeping their OG
  cards. Also fixed en route: `spaceScale.toCss` silently ignored the
  variable prefix (extra-arg call that `astro build` never caught — the
  build doesn't type-check; `npx tsc --noEmit` is now part of the checklist
  and docs).

- **Feedback round on the foundations suite** (branch
  `feature/foundations-suite`, same PR). Jump links removed; body font back
  to fixed 18px; type default viewport aligned to 320–1440 suite-wide; font
  stacks moved from Foundations into the Type tool (they're typography —
  `TypeScaleConfig` gained the three stacks, `#t=` grew a pipe-appended
  stacks block, legacy links still decode); border widths became a T-shirt
  ladder (`s`–`4xl`) with a step-count control; the elevation shadow color is
  pickable from the saved palette's 500/900 shades; motion re-laid-out as
  three horizontal easing cards; and **all exports consolidated into one
  `/export` nav destination** (per-tool export blocks and the old CodeBlock
  deleted; CSS/Tailwind/Markdown/Tokens + color-format + prefix in one
  place). Also fixed for real: `useHashSync` no longer writes URL/autosave
  until the value changes — the mount-time replaceState could abort an
  in-flight nav click and clobbered the previous session's autosave. (And a
  testing gotcha for posterity: piping Playwright output to a file inside
  the repo triggers dev-server reload loops that reset island state
  mid-test; write logs outside the project.)
- **The 2026-07 improvement backlog, whole** (branch
  `feature/foundations-suite`). In order: dead `ContrastLevel.tsx` deleted
  (old open item 1); shared `ExportBlock` + `useHashSync`/`useCopied` hooks
  replacing three hand-rolled copies (Prism scoped to the block; copy buttons
  announce via aria-live); color export formats extracted into `colorUtils`
  and every engine's builders made prefix-aware (the **variable prefix**
  field); global.css cleanup (full blue ramp generated by the app's own
  engine, red/code tokens replacing stray hexes, dead black-600–900 deleted,
  fluid body size); `ColorScale` component renamed `ShadeRamp`; the
  **Foundations tool** at `/foundations` (radii, borders, elevation with dark
  variant, font stacks, motion — engine in `utils/foundations.ts`, `#f=`
  hash sync); the **whole-system export** (`utils/systemExport.ts`) merging
  every tool's autosave into one CSS/Tailwind/DTCG file with the documented
  mode strategy; restore-autosave banner (plus the fix for the autosave being
  clobbered on load); px+rem readouts; jump links; **site dark mode** as a
  pure token remap (verified in both schemes); per-tool OG cards.
- **DTCG 2025.10 compliance across all three tools** (branches
  `fix/dtcg-color-object` #45, `feature/download-code-snippet` #46). Color
  `$value`s became color objects (`colorUtils.hexToDtcgColor`). Type and Space
  dimension `$value`s became `{ value, unit }` objects
  (`typeScale.remDimension`); since a `clamp()` can't be a DTCG dimension, both
  flatten to `min`/`max` anchor groups that import as Figma modes. Every export
  block also gained a **Download .txt** button (`utils/download.ts`).
- **Space & Grid calculator** (branch `feature/space-grid-calculator`). A third
  tool at `/space`: fluid spacing scale (T-shirt sizes 3xs–3xl on an 8pt grid
  by default + one-up pairs) and a matching column grid, in
  `utils/spaceScale.ts` (reusing `typeScale`'s `clampFor`/`pxToRem`/`round`).
  A `SpaceScale` island with own inputs (viewport 320–1440), a size table with
  blue preview swatches, pair bars, a grid section (gutter/container/columns +
  @min-column rounding), CSS/Tailwind/Tokens export, and `#s=` URL sync. Added
  to the nav (ruler icon) and the smoke suite. Output matches utopia.fyi.
- **Type Scale calculator** (branch `feature/type-scale-calculator`). A second
  tool at `/type`: fluid type-scale math in `utils/typeScale.ts`
  (`generateTypeScale` / `toCss` / named ratios), a `TypeScale` island with
  min/max viewport + size + ratio inputs, steps up/down, a preview-viewport
  slider, and a copyable `:root` block of `clamp()` custom properties
  (matches utopia.fyi). Added a shared top nav (`SiteNav`) and footer
  (`SiteFooter`) across both tools, per-page titles/descriptions in `Layout`,
  and replaced the scaffolding spec with real smoke tests (`smoke.spec.ts`).
- **Ramp collapse fix for near-endpoint bases** (branch
  `fix/ramp-collapse-light-base`). A base whose OKLCH lightness sat at an
  endpoint (e.g. near-white `#EEF6FF`) collapsed the short side of the ramp to
  one repeated color; each side's endpoint is now pushed out to keep a minimum
  per-step lightness gap (`MIN_STEP_L`), clamped at white/black.
- **Color selection: naming + designer optimizations** (branch
  `feature/contrast-picker-redesign`). Editable, hue-auto-named scales; names
  flow into the export (slugified + de-duped) and contrast labels; varied
  default color per new scale; click-to-copy swatch hex; reset-palette control.
- **Shareable / persistent palette** (branch `feature/shareable-palette`).
  Palette serialized to the URL hash (`#p=name:hex,…`) with live sync + a copy
  link button; `localStorage` autosave (write-only, not auto-restored). URL wins
  over default on load; malformed hashes fall back to the default.
- **Design Tokens (DTCG) JSON export** (branch `feature/design-tokens-export`).
  New `tokens` format in `CodeBlock` emitting W3C Design Tokens
  (`{ slug: { shade: { $type, $value } } }`) for Style Dictionary /
  Tokens Studio / Figma; JSON syntax-highlighted; color-format selector hidden.
- **OKLCH shade generation** (branch `feature/oklch-ramp`). Ramps built in OKLCH
  (perceptual): base anchors 500, lightness interpolates to fixed light/dark
  endpoints holding hue, chroma tapers at the ends, with binary-search gamut
  mapping. Even, hue-stable steps replacing the sRGB white/black mix.
- **CSS + Dark Mode export** (branch `feature/dark-mode-export`). New `cssDark`
  format: the `:root` light block plus a `@media (prefers-color-scheme: dark)`
  block where each shade takes its mirror value (50↔900, …), keeping hue/chroma.
  Respects the color-format selector. Later extended dark mode to Tailwind 4
  (`.dark` block), the Markdown style guide (Dark column), and Design Tokens
  (top-level `light`/`dark` groups), sharing `colorUtils.mirrorHexes`.
- **Colorblind simulation** (branch `feature/colorblind-simulation`). A fixed
  bottom bar (`CvdBar`) toggles a page-wide SVG `feColorMatrix` filter via a
  `body.cvd-*` class for protanopia / deuteranopia / tritanopia / achromatopsia;
  the filter covers `main` + `footer`, leaving the bar itself unfiltered.
- **Quick wins** (branch `feature/quick-wins`). Per-scale copy (later changed to
  SVG copy, below); reorder scales with up/down buttons (export + URL order
  follows); bulk-paste hex (`colorUtils.parseHexList`) to create several
  auto-named scales at once.
- **Compact scale rows** (branch `style/compact-scale-row`). Redesigned the
  color-selection rows: shade number + hex live inside each full-height swatch
  (auto black/white label per `colorUtils.readableTextColor`), slimmed name/hex
  inputs, tighter rows, and an icon cluster (copy / up / down / remove) under
  the input so more scales fit on screen.
- **SVG copy for Figma** (branch `feature/contrast-card-svg-copy`). Copy a
  scale (`colorUtils.scaleToSvg`), the whole palette (`paletteToSvg`), or the
  entire contrast grid (`contrastGridToSvg`) as an SVG of named, editable
  rectangles — written to the clipboard under both `text/plain` and
  `image/svg+xml` (`utils/clipboard.copySvg`) so it pastes into Figma as vector
  with `id`-named layers. Same branch: loaded palettes re-derive their name on
  recolor (fixes a stale-name bug), and a duplicate scale's name field shows
  its de-duped export slug (e.g. `blue-2`).
