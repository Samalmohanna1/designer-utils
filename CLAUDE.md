# CLAUDE.md

Project context and working rules for Claude Code in this repo. This file is
the source of truth for how to work on this codebase. Re-read it when in doubt
about architecture or conventions.

---

## What this is

**Designer Utils** (MYOL Creative tools suite) — a design-system-foundations
builder that lives on **ONE page** (`/`). A sticky top nav
([SiteNav](./src/components/SiteNav.astro)) jumps between the sections (JS
`scrollIntoView`, never `#hash` navigation — the hash carries state), and one
React island ([DesignSystemApp](./src/components/DesignSystemApp.tsx)) owns
every section's state (see **Single-page architecture**):

- **Color Scales** (`#colors`, the original tool) — build color scales, check
  WCAG contrast, copy swatches to Figma. The bulk of this doc.
- **Type Scales** (`#type`) — a fluid type-scale calculator: body size and
  modular-scale ratio at each shared viewport anchor, preview every step.
  (Font picking was removed — see the **Type Scale** entry.)
- **Space & Grid** (`#space`) — a fluid spacing scale (an editable ladder of
  sizes, T-shirt 3xs–3xl on an 8px mobile unit by default, plus pairs: one-up as a
  toggle, and your own) and a matching column grid. See the **Space & Grid** entry.
- **Details** (`#foundations`; it was "Foundations", and the code still
  says so) — the remaining token layers, each optional: corner radii and
  border widths (each an editable ladder), elevation shadows (tint
  pickable from ANY shade of the live palette). See the **Foundations**
  entry.
- **Export** (`#export`) — THE export surface for the whole suite: every
  section's LIVE state as Figma variable files, one CSS file, and a
  Markdown style guide. See the **Unified system export** entry.

A **global bar** along the bottom of the page carries what isn't any one
section's: undo/redo, the saved state, the two global inputs — the one
**viewport range** that drives every fluid scale (type, space, grid; see
**Shared viewport**) and the variable prefix — the vision simulation, and
Share. See **Global bar**. The old per-tool routes
(`/type`, `/space`, `/foundations`, `/export`) survive as redirect stubs that
keep their OG cards and forward any legacy hash to `/?go=<section>#…`.

The repo is still named "color-scale-generator"; the color section is the
original tool and most of this file describes it. The site itself has a dark
mode (see **Site dark mode**).

### Color Scales section

What the color section does, top to bottom:

1. **Generate scales.** Enter one or more base hex colors; each expands into a
   10-step shade ramp (50–900). The bar's Vision panel can simulate color
   blindness (protanopia / deuteranopia / tritanopia / achromatopsia) across
   the whole page.
2. **Check contrast.** Every unique shade across every scale is paired against
   every other, and combinations meeting at least 3:1 are listed with their
   WCAG level (AAA / AA / AA Large), minimum text size, and a live preview.
3. **Export.** Handled by the Export section (see **Unified system
   export**), split by destination. **For Figma:** W3C Design Tokens (DTCG
   2025.10) shaped for Figma's variable importer — one `.json` per mode,
   downloadable singly or as one `.zip` with a folder per collection (see
   **Figma-ready token files**). **For code:** **CSS** (`:root` plus a
   `prefers-color-scheme: dark` block with the ramp inverted, in **hex /
   HSL / RGB**) and a **Markdown style guide** (every layer's variables and
   values — per color a Hex + HSL + Dark table with WCAG text-on-white/black
   notes — and an example), with one-click copy or download.
   (A Tailwind 4 `@theme` format was dropped 2026-11-28.) One optional variable prefix
   covers both (see **Variable prefix**).
4. **Share.** The whole system — and the variable prefix — lives in the
   URL hash as named fields (`#v=3&colors=blue:5799DB&prefix=brand&…`,
   defaults omitted), so editing updates the link live and a shared link
   reopens the exact state; the bar's **Share** copies it. The same string
   is autosaved to `localStorage` (written, but not auto-restored — the URL
   or the default wins on load). See the **State sharing** glossary
   entry.

Deployed at <https://tools.myol-creative.com/>. There is no backend — it's a
fully static Astro site with a client-rendered React island.

## Companion docs

- **[PLAN.md](./PLAN.md)** — tracked follow-up work. Read the relevant item
  before starting it; mark items done as they ship.
- **[README.md](./README.md)** — setup, local dev, deploy. <!-- keep in sync -->

Keep CLAUDE.md, PLAN.md, and README.md **in sync with reality**. When a change
makes any of them stale — new surface, new dependency, removed file, changed
command — the doc update is **part of that change, not a follow-up**.

---

## Stack & architecture

- **Astro 7** static site (`output` default = static; Node ≥ 22.12). Config in
  [astro.config.mjs](./astro.config.mjs). Astro 7's default `compressHTML:
  'jsx'` strips whitespace that contains a newline between inline elements in
  `.astro` markup — keep text and an adjacent `<a>`/`<em>` on one line with an
  explicit space (see the redirect stubs); React components are unaffected.
- **React 19** for interactivity, via `@astrojs/react`. The whole suite is ONE
  React island mounted with `client:load` from
  [index.astro](./src/pages/index.astro) → `DesignSystemApp`. The global bar
  is part of that island too, rendered through a portal into a host outside
  `<main>` (see **Global bar**).
- **Tailwind CSS 4** via the `@tailwindcss/vite` plugin (no `tailwind.config`
  file — theme is defined in CSS with `@theme`, see
  [src/styles/global.css](./src/styles/global.css)).
- **Prism.js** for syntax-highlighting the exported code block
  (`prism-tomorrow` theme, CSS grammar).
- **PostHog** analytics, initialized inline in
  [src/layouts/Layout.astro](./src/layouts/Layout.astro).
- **Playwright** for end-to-end tests, run in CI via GitHub Actions.
- **TypeScript** throughout (`astro/tsconfigs/strict` — see
  [tsconfig.json](./tsconfig.json)); `typescript` is an explicit devDependency
  because `npm run typecheck` is part of the completion checklist.

No database, no auth, no API. All color math runs in the browser.

### Project layout

```
src/
  pages/
    index.astro           THE page: SiteNav + <DesignSystemApp> + SiteFooter + the #app-bar host the global bar portals into.
    type.astro            Redirect stub (kept for old links + its OG card) → /?go=type + legacy hash.
    space.astro           Redirect stub → /?go=space.
    foundations.astro     Redirect stub → /?go=foundations.
    export.astro          Redirect stub → /?go=export.
  layouts/Layout.astro    HTML shell: meta/OG tags (per-page title/description/path/image), PostHog, bg pattern, CVD SVG filters (+ the global CSS that applies them to main/footer).
  components/
    SiteNav.astro         Sticky top nav; items scroll to sections via JS (never #hash nav — the hash is state) + IntersectionObserver current-section highlight (aria-current). The same static dark strip as the bottom bar; each item shows its step number (utils/sections).
    SectionHeading.tsx    A section's h2: its step number (aria-hidden, in a circle, the digit trimmed to its cap height with `trim-to-caps` so it centers) + its title, both from utils/sections, + an optional right-hand `actions` slot.
    SubHeading.tsx        A sub-section's h3 (sentence case, two steps below the h2).
    LadderEditor.tsx      A scale's named sizes as an editable table on its canvas: name + multiplier per row (with what it comes to, from the caller), remove, add smaller / larger at the ends, a preset menu, optional fixed rows (a radius's none and full), and an optional nameCheck for a section's own naming rule (space: a pair's name). Used by space sizes, radii, and border widths.
    SplitLayout.tsx       A tool's body: a rail (the section or sub-section heading, its one-line intro, then the controls; 20rem, sticky) beside a preview canvas (a named region on cream-300) whose top lines up with the heading, from lg; stacked below.
    previewStyles.ts      How the previews draw a size, radius, or column: PREVIEW_SHAPE (the accent fill with a black-400 outline) and GUTTER_HATCH.
    buttonStyles.ts       buttonClass(variant, size): the one source of button looks — primary / secondary / ghost / selected / success / danger / terminal / bar / active × sm (32px) / md (36px) / icon (32px square). Also CONTROL_HEIGHT and inputClass(sm | md), so selects and text inputs match a button height, and NARROW_NUMBER / NO_SPIN for short number fields (no spin buttons, which clipped 0.25 to "0.2").
    SiteFooter.astro      Shared footer: the author credit link, and the copyright line (2024 to this year). The year is the build's in the HTML, then a one-line inline script sets it from the visitor's clock, so a static build doesn't go stale between deploys.
    DesignSystemApp.tsx   THE island. Owns ALL state (scales/type/space/grid/foundations and the variable prefix, as one Snapshot), the undo history, the hash sync + autosave of that snapshot as one string (and its saved state), bar notices, the restore banner, and the /?go= scroll. Composes the five sections and portals the GlobalBar.
    GlobalBar.tsx         The bottom strip: undo/redo (+ Ctrl/Cmd+Z), saved state / notices, the screen widths and variable prefix as labelled fields (the prefix keeps a typed draft, committing the sanitized form), the vision-simulation chip + Vision popover, and Share.
    ColorSection.tsx      Color section (was App.tsx). Handlers over the passed-down setScales; exports ScaleState/defaultScales/scalesFromEntries.
    ColorInput.tsx        Name field + native color picker + HexInput for one scale.
    HexInput.tsx          The shared hex text field: tolerates a half-typed value, commits only a valid #RRGGBB, resyncs when the color changes elsewhere. Used by ColorInput and ColorPick.
    PalettePicker.tsx     A palette color picker: a button showing the current color, opening every shade of every scale as a compact grid floating over the page (a row per scale, 50 to 900, the hovered shade named under it). A pick, Esc, or a click or Tab away closes it; the arrow keys move. Used for each elevation mode's Background and Foreground, and by ColorPick.
    ColorPick.tsx         A color kept as a hex (each mode's elevation shadow): a PalettePicker with a Custom row (a native picker and its HexInput) under the swatches, for a color the palette doesn't have — black, the default.
    ShadeRamp.tsx         Renders the 10 swatches (50–900) for one base color (renamed from ColorScale.tsx — collided with the ColorScale type).
    ContrastChecker.tsx   Pick-a-background → legible-foregrounds cards, laid out on the page (no card, no inner scroll); the whole grid copies as one SVG.
    TypeSection.tsx       Type section (was TypeScale.tsx). Scale controls (body size + ratio per screen width, steps) + the device-slider preview.
    SpaceSection.tsx      Space & Grid section (was SpaceScale.tsx). Base sizes + size table + pairs + grid; no viewport fields (shared control).
    FoundationsSection.tsx The Details section (was Foundations.tsx). Radii/borders/elevation, each a Part with an Include switch (off: just its heading and the switch); shadow tint pickable from every shade of the live palette prop.
    ExportSection.tsx     Export section (was SystemExport.tsx): a list of what you take away, grouped For Figma (variables .zip, shadows, the import how-to) and For code (CSS, style guide — each Preview / Copy / Download; the CSS row also has its color-values select). All from the LIVE SystemState prop — no localStorage indirection.
    ExportRow.tsx         One row of that list: title, one-line description, actions, and (for code) its preview.
    CopyButton.tsx        A Copy button with its own brief Copied! state; `onCopy(done)` does the writing, so text and SVG copies share it.
    CodePreview.tsx       One code file, Prism-highlighted (scoped), folded past 14 lines with Show all. Opened from its row's Preview button.
    Field.tsx             The shared labeled number input (was triplicated across sections), with an optional one-line `hint` (aria-describedby). Shows what's typed but commits only a value within `min`/`max` that passes `check` (a section's own math), saying why in a FieldNote otherwise; blur puts the last good value back.
    FieldNote.tsx         Why a field won't take what's typed: black-400 words beside a notice-colored icon. Used by Field and LadderEditor.
    MoreInfo.tsx          A closed-by-default disclosure (native <details>), now only for the export's Figma import steps.
    icons.ts              Icon paths used by more than one component (the × of remove/dismiss buttons).
  hooks/
    useHashSync.ts        URL-hash persistence (mount read → hydrated gate → replaceState live-sync; decode owns URI-decoding) + useAutosave (write-on-change localStorage, reporting each write). Used by DesignSystemApp.
    useUndoHistory.ts     Undo/redo over DesignSystemApp's snapshot (rules in utils/history); records every change it didn't write back itself.
    useCopied.ts          Shared copied!-feedback state with the reset timer.
  utils/
    colorUtils.ts         All color math + shared types, the SVG-export builders, and the color export formats (paletteShadeData/paletteCss/paletteMarkdown/paletteTokens). The one place color logic lives.
    typeScale.ts          Fluid type-scale math: step sizes + clamp() builder + named ratios + CSS/Tokens/Markdown emitters. Exports clampFor/pxToRem/round/withPrefix/remDimension (shared with the other engines).
    spaceScale.ts         Fluid space + grid math: the size ladder (SPACE_PRESETS) + one-up pairs + column/grid calc + CSS/Tokens/Markdown emitters. Reuses typeScale's clampFor. The one place space/grid logic lives.
    ladder.ts             Ladders: named stops, each a multiple of a base. The link codec (name:multiplier), name rules (nameProblem), presets matching, and adding a stop at either end (next T-shirt or numbered name, the ladder's own step).
    foundations.ts        Radii/borders/elevation math + CSS/Tokens/Markdown emitters + the shadows SVG for Figma. The one place foundations logic lives.
    systemExport.ts       The whole-system merge (CSS/Markdown/DTCG): SystemState, systemCss / systemMarkdown (the engines' style-guide sections in page order, then a usage example) / systemTokenFiles, and the Figma shaping.
    markdown.ts           The style guide's building blocks (code, table, blocks), shared by the engines that each write a section of it.
    systemLink.ts         The share link and autosave: format 2's named fields (encodeSystem / decodeSystem), the reader for links and saves from before it, readSavedSystem for the restore banner, and the STORAGE_KEY.
    clipboard.ts          copySvg: writes an SVG to the clipboard as text/plain + image/svg+xml (Figma paste). Shared by ColorSection + ContrastChecker.
    download.ts           downloadFile: saves a string or bytes as a file via a Blob URL (MIME type from the extension). Used by the export section.
    zip.ts                zipFiles: a hand-rolled store-only .zip writer (CRC-32, UTF-8 names) for the Figma download — no dependency.
    history.ts            Undo/redo as pure transitions (record / undo / redo, coalescing edits within 600ms into one step, capped at 100).
    sections.ts           SECTIONS: the five sections in workflow order (id + label); the order is each one's step number, shared by SiteNav, SectionHeading, and the ?go= scroll.
  styles/
    global.css            Tailwind import + @theme tokens (color ramps, the semantic role layer, fonts, fluid type, spacing) + the dark-mode remap (roles only) + the @font-face block.
    reset.css             CSS reset (imported into the base layer).
  assets/                 SVGs used by the build.
public/                   Static files served as-is: fonts/ (woff2), favicon.svg, og-image.png + per-tool og-type/og-space/og-foundations.png (used by the redirect stubs).
tests/
  smoke.spec.ts           Playwright specs: every section, the nav, the shared viewport, the Figma-ready token files, the global bar (undo/redo, notices, vision, Share, its height and scheme), the link and the restore banner (the prefix surviving a reload, both save formats), the ladder editors (rename, resize, add, remove, presets, a refused name, a refused order or size under the floor), space pairs (the one-up toggle, adding and removing your own, a pair following a rename, a size refused a pair's name), the step numbers centered in their circles (measured ink, within 0.4px), a scale's name and hex fields ending on one edge, number fields showing their whole value, the grid and screen widths refusing what can't be drawn, each detail part switching off and leaving the exports, each elevation mode on its own palette shades (its most neutral scale by default, the cards in the foreground with black or white numbers, and following a recolored scale), its palettes opening over the preview rather than into it (on screen on a phone, by keyboard too), no-horizontal-scroll at each breakpoint, the footer's copyright year following the visitor's clock, and the legacy redirects.
  unit/*.test.ts          Engine unit tests on `node --test` — one file per src/utils engine, plus theme.test.ts which parses global.css and pins the chrome's contrast ratios and @font-face weights in both schemes.
```

**`colorUtils.ts` is the engine.** Shade generation, hex/RGB/HSL/OKLCH
conversion, and WCAG luminance/contrast all live there as a single exported
`colorUtils` object, plus the shared `ColorScale` / `ColorInfo` types. Add new
color logic here, not inline in components.

#### How shades are generated

`generateShades` works in **OKLCH** (a perceptual color space) so steps are
visually even and hue stays stable across the ramp. The base color anchors
**500** (`BASE_INDEX`) and is returned unchanged; lighter shades (50–400)
interpolate lightness up toward `LIGHTEST_L`, darker shades (600–900) down toward
`DARKEST_L`, keeping the base's hue. Chroma tapers toward the light/dark ends.
`oklchToHex` does a binary-search **gamut map** — when a target is outside sRGB
it lowers chroma (preserving hue + lightness) rather than clamping channels,
which would shift the hue. So the base hex you enter is always the `500` swatch,
and the ramp is monotonic in lightness for any input.

#### Contrast table

`ContrastChecker` flattens every scale's shades, dedupes by hex, then compares
every unique pair (O(n²)). Pairs scoring ≥ 3:1 are kept and sorted high-to-low.
Thresholds: **AAA ≥ 7**, **AA ≥ 4.5**, **AA Large ≥ 3.1**.

---

## Coding conventions

- **TypeScript strict.** No `any` / `@ts-ignore` without a same-line written
  justification. The build fails on type errors; don't paper over them.
- **Color/contrast logic lives in [colorUtils.ts](./src/utils/colorUtils.ts).**
  Don't reimplement hex parsing, mixing, or contrast math inside a component —
  import it. If a value or helper is reused, lift it into `colorUtils`.
- **Tailwind 4, CSS-first.** Design tokens (colors like `cream-*`, `black-*`,
  `yellow-*`; fluid type `text-step-*`; spacing `2xs`/`s`/`xl`; fonts) are
  defined in [global.css](./src/styles/global.css) under `@theme`. Use the
  existing tokens; add a new one to `@theme` before using it rather than
  hardcoding hex/px inline. There is **no `tailwind.config` file** — don't add
  one to define theme values.
- **Never size a width with a spacing name that is also a container size**
  (`max-w-`/`min-w-`/`w-`/`basis-` + `3xs`, `2xs`, `xs`, `xl`, `2xl`,
  `3xl`). Tailwind 4 resolves those against the spacing scale first, and
  ours is the fluid `--spacing-*`, so `max-w-xs` comes out ~18px, not 20rem —
  it once squeezed every hinted field to one letter per line. Use `sm` /
  `md` / `lg` (container-only names) or an arbitrary value;
  [theme.test.ts](./tests/unit/theme.test.ts) scans `src/` and fails on a
  colliding class.
- **No comments unless the WHY is non-obvious** — a hidden constraint or a
  surprising workaround. Don't explain WHAT the code does. No `TODO`s without an
  owner.
- **Single responsibility.** One React component per file, default-exported.
  Keep state ownership in `DesignSystemApp.tsx`; the section components stay
  presentational-ish and receive their slice of state (plus a setter/onChange)
  as props.
- **Naming:** PascalCase components/types (and component file names, matching
  the existing files), camelCase functions/variables, SCREAMING_SNAKE for
  constants. Descriptive names; no obscure abbreviations.
- **No dead code.** No commented-out blocks or scaffolding for unagreed
  features. Prefer deletion over deprecation.
- **No emojis in code or commit messages** unless explicitly asked. Section
  headings carry their step number via `SectionHeading`, not emoji (the
  emoji headings went in the 2026-11 visual cleanup; the monochrome icons
  that replaced them gave way to numbers, which say where you are in the
  workflow).

## Dependency policy

Keep dependencies minimal. **Do not add libraries** unless the task explicitly
requires them — justify any new dependency in your message *before* installing.
The whole tool runs on hand-written color math with no color library on purpose.

Current dependencies and why:

- `astro`, `@astrojs/react`, `react`, `react-dom` — framework + interactive island.
- `tailwindcss`, `@tailwindcss/vite` — styling.
- `prismjs` (`@types/prismjs`) — syntax highlighting in the export block.
- `posthog-js` — product analytics.
- `@playwright/test` — end-to-end tests.
- `typescript` — the strict type check (`npm run typecheck`); Astro no longer
  pulls it in transitively.

---

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Astro dev server at `http://localhost:4321`. |
| `npm run build` | Static production build. |
| `npm run preview` | Serve the built output locally. |
| `npm test` | Unit tests then e2e. |
| `npm run test:unit` | Engine unit tests on Node's built-in runner (no browser, ~0.2s). |
| `npm run test:e2e` | The Playwright suite (auto-starts `npm run dev -- --ignore-lock`, or reuses a server already on 4321). If another project holds 4321 the suite would test *that* app — set `E2E_PORT=4399` (any free port) and it starts its own server there. |

There is **no separate lint script.** Note `astro build` transpiles WITHOUT
type-checking (esbuild strips types) — run `npm run typecheck` for the strict
check; both must pass before a change is complete.

**Use `npm run typecheck`, not a bare `npx tsc --noEmit`.** The script runs
`astro sync` first, which writes the gitignored `.astro/types.d.ts`. That file
is the only thing referencing `astro/client`, and `astro/client` is what
declares side-effect `*.css` imports — so without it `tsc` fails on
`CodePreview`'s Prism theme import with TS2882. A bare `tsc` only passes on a
machine that has already built or run the dev server, which is exactly why CI
went red on a clean checkout while every local run looked fine.

Astro 7's `astro dev` is a **managed server**: it writes a lock file
(`.astro/dev.json`) and, when it detects an AI-agent environment, daemonizes
itself (`astro dev status` / `logs` / `stop`). That is why the Playwright
`webServer` command passes `--ignore-lock` — it keeps the harness-owned server
in the foreground and independent of any dev server the user is running.

---

## Testing

- **Two suites, two runners.** `tests/unit/*.test.ts` are engine unit tests on
  Node's built-in runner (`node --test`); `tests/*.spec.ts` are Playwright
  browser specs. Playwright's `testMatch` is pinned to `**/*.spec.ts` so it
  never tries to run the unit files. **Adding a test runner as a dependency
  isn't necessary** — Node strips the TypeScript itself. That is also why the
  engines import each other with explicit `.ts` extensions
  (`allowImportingTsExtensions` in [tsconfig.json](./tsconfig.json)): without
  them Node can't resolve the imports, though Vite/Astro are fine either way.
- **Unit-test the engines, not the components.** The math and the codecs live
  in `src/utils/*` as pure functions — test them directly there (ramp
  endpoints, contrast tiers, hash round-trips and their legacy formats, the
  Figma token shaping) rather than driving a browser to reach them.
- **Playwright e2e** under [tests/](./tests/), configured in
  [playwright.config.ts](./playwright.config.ts). The config starts the dev
  server automatically and runs chromium/firefox/webkit.
- [tests/smoke.spec.ts](./tests/smoke.spec.ts) is the suite: every section,
  the nav, the shared viewport, exports, and the legacy redirects. Extend it
  (or add sibling specs) with assertions on actual behavior — scale
  generation, the contrast table, format switching, copy-to-clipboard.
- **Test feature behavior, not just that the page loads.** For color math,
  cover `colorUtils` directly (shade ramp endpoints, contrast thresholds at
  3.1/4.5/7, hex/HSL/RGB conversion).
- Tests must pass before a change is considered complete; CI
  ([.github/workflows/playwright.yml](./.github/workflows/playwright.yml)) runs
  them on every push/PR to `main`.

## Design system & UX standards

- **Copy: short, at the point of use, in the user's words.** Users said the
  long descriptions went unread and still left them confused about what a
  control was *for*. So: a section intro is one sentence; what a value *is*
  goes in that field's `hint` (one line); and clear sub-headings do the
  rest. The "How the type/space scale works" disclosures were dropped as
  long and rambling — if a fact matters, it's the intro sentence or a
  hint. (`MoreInfo` remains only for the Figma import steps.) Say
  **Mobile / Desktop** — never
  `min`/`max`, `@min`/`@max`, or "viewport anchor" — for the two screen
  widths, because that's also what the Figma modes are called. Name what a
  base value is the base *of* (`Space unit`, the `s` size; `Body size`, step
  0).
- **Pull colors, type, and spacing from the `@theme` tokens** in
  [global.css](./src/styles/global.css) rather than inventing inline values. If
  a value isn't there, add it to `@theme` first, then use it — and never reach
  for a framework default (Tailwind's `green-*`, `red-700`) that the palette
  doesn't own, because the dark remap then has to patch someone else's values.
- **Reach for a semantic role before a ramp step** when the color means
  something: `bg-success-soft`, `text-notice`, `hover:bg-danger`,
  `bg-tier-aaa`, `bg-accent`. The ramps (`black-*`, `cream-*`, `blue-*`,
  `yellow-*`, `green-*`, `red-*`) are the raw palette, and a literal step is
  right for surfaces and chrome; a *state* should say what it is. See
  **Semantic color roles**.
- **The site has a dark mode** implemented purely as a token remap under
  `prefers-color-scheme: dark` in global.css (see **Site dark mode** in the
  glossary). New UI must work in both themes: pair tokens that flip together
  (`bg-black-500` + `text-cream-100`), and use the static `code-*`
  tokens for surfaces that must not flip.
- **This tool is itself an accessibility utility — hold its own UI to a high
  bar.** Target WCAG AAA contrast (7:1 normal text, 4.5:1 large) for the app's
  own chrome, and 3:1 for non-text UI (focus rings, control borders) per WCAG
  2.1 SC 1.4.11. Verify pairs; don't eyeball them — and verify **both
  schemes**, since a token that flips can pass in one and fail in the other.
  Compute with the app's own engine (`colorUtils.getContrastRatio`); the
  theme pairs are pinned in
  [tests/unit/theme.test.ts](./tests/unit/theme.test.ts).
- **Buttons come from `buttonClass`** in
  [buttonStyles.ts](./src/components/buttonStyles.ts) — never a hand-rolled
  class string. Hovers are a quiet `black-50` tint (secondary/ghost) or the
  accent (primary/terminal); the old invert-to-black made every hover a
  flash. Containers: the page card is the only box — sections are separated
  by a rule and space, sub-sections by space alone. A surface that *is*
  content (the contrast grid, the code preview, the elevation preview
  panels) keeps its own fill.
- **Two control heights, one label size.** Every button, input, and select
  is 32px (`sm`, `icon`; inline and row actions, the scale row's fields) or
  36px (`md`, `CONTROL_HEIGHT`/`inputClass()`; a section's main action and
  form fields), and every button label is `text-step--2`. Don't set a
  height on a control by hand: a 48px segmented control beside a 36px
  select, and big-type buttons beside small ones, were what made the export
  look uneven.
- **Controls beside their preview.** Type, Space & Grid, and each
  Foundations part lay out through `SplitLayout`: the controls in a narrow
  column that stays in view (sticky from `lg:`), and what they make on a
  tinted canvas beside it. Stacked full width, every section looked alike
  and the type scale's fields sat a scroll away from their preview; side by
  side, a change and its result are on screen together, and "what you set"
  and "what it makes" read as different things. New tools follow the
  pattern; fields in the controls column stay compact (a `w-32` wrapper for
  a short number) rather than stretching. **A setting that belongs to one
  part of the preview sits in the card with that part**, not in the rail:
  a scale's named sizes (the `LadderEditor` table is their preview, so
  listing them in the rail too would only repeat them), and each
  elevation mode's background, foreground, and shadow color, over the
  panel they paint. The rail keeps
  what applies to the whole preview (a base size, the shadow intensity). **The heading heads the rail**:
  the section's h2 (or a part's h3) and its one-line intro are the first
  thing in the controls column, so the canvas's top edge lines up with
  the heading instead of hanging below a block of copy. An e2e test holds
  the side-by-side layout and that alignment at 1280px, and the stack at
  390px.
- **Tight vertical rhythm.** Sections are a rule with one `l` step either
  side (`mt-l pt-l`); a part within a section is `mt-l`; the page intro is
  `mb-m`. No `xl`+ margins — 72px blocks under an intro only pushed the
  content down the page.
- **The nav navigates, the bar acts — and they look like one frame.** The
  top nav wears the bottom bar's static dark strip and button treatment;
  the current section is the accent (an underline, and its step number
  filled). The bottom bar is tools (undo, status, the global fields,
  vision, share). Don't put a jump-to-section in the bar or a tool in the
  nav.
- **Secondary text is `black-400`.** Units, px readouts, and step labels
  included: `black-300` only reaches AA, and theme.test.ts fails on any
  `text-black-50…300` in `src/`. The lighter ink steps are for lines and
  fills.
- **Accessibility beyond contrast:** semantic HTML first, ARIA only when needed.
  Every form control has a label (note `ColorInput` uses an `sr-only` label and
  the bar's fields use `htmlFor`). Keyboard navigation and visible
  focus on every interactive element. Content takes the room it needs on
  the page rather than scrolling inside a box (the contrast results used to
  scroll in a card).
- **Mobile-first / responsive.** Layout already switches at `sm:`/`md:`
  breakpoints and type is fluid (`clamp`-based `text-step-*`). Test at
  representative widths before calling a change done.

---

## Git & workflow

> ### ⚠ Never work on `main`.
>
> **Before the first file edit of any task, run `git branch --show-current`.**
> If it returns `main`, create a branch *before* the first edit:
>
> ```
> git fetch origin
> git checkout -b <type>/<short-name> origin/main
> ```

- **Branch fresh, don't reuse.** Cut each task branch from `origin/main`. Prefer
  `fetch` over `pull`. One branch per logical change; one PR per branch. This
  repo's history shows the convention clearly (e.g. `chore/updatePackages`,
  `style/layoutFix`, `fix/acsb`).
- **Branch naming:** semantic prefix + kebab-case slug, slash-separated:
  - `feature/` — new functionality
  - `fix/` — bug fixes
  - `chore/` — maintenance, deps, config, docs
  - `refactor/` — restructuring with no behavior change
  - `style/` — visual polish, no behavior change
  - `test/` — adding or improving tests
- **Commits:** small, focused, conventional prefix (`feat:`, `fix:`,
  `refactor:`, `chore:`, `style:`, `docs:`). The *why* in the body when it isn't
  obvious. Always create new commits — never amend pushed commits.
- **No AI attribution.** Never add `Co-Authored-By` or any AI-attribution
  trailer. Commits are authored solely by the user's git config.
- **Don't push or merge to `main` yourself.** After checks pass, stage and
  commit. The user reviews and opens the PR (the workflow here is PR-based —
  merged via GitHub pull requests).
- **Surface the PR description in chat when a branch is ready** — full Summary +
  Test plan, ready to paste.
- **Confirm before destructive ops** (`reset --hard`, force-push, `branch -D`,
  `clean -f`, `--no-verify`). Read-only investigation never needs confirmation.

## Deploy

The site is static and published at <https://tools.myol-creative.com/>. Deploys
track `main` (merge the PR → production rebuilds). After a deploy, sanity-check
the live page reflects the merged commit before calling anything fixed.

---

## Domain glossary

- **Scale** — one base color and the 10 shades derived from it. The app supports
  multiple scales at once; each has a numeric `id`, a base `color`, and a
  `name`. The `name` is **auto-derived from the hue** (`colorUtils.nameFromHex`,
  e.g. blue) until the user edits it, after which it's left alone (tracked by
  `nameEdited` on `ColorSection`'s exported `ScaleState`, *not* on the shared
  `ColorScale` type).
  **Array order is the export/contrast order** — up/down buttons reorder it.
  Scales can be bulk-created by pasting a hex list (`colorUtils.parseHexList`),
  and each scale's ramp can be copied as a labeled-swatch SVG
  (`colorUtils.scaleToSvg`), so it pastes into Figma (or any vector tool) as
  named, editable rectangles — each group carries `id="<slug>-<shade>"`
  (e.g. `blue-500`), which Figma reads as the layer name on import. The whole
  palette can also be copied at once (`colorUtils.paletteToSvg`, the **Copy
  palette SVG** button in the section header) — one row per scale, stacked in array
  order. Both share `colorUtils.swatchRowSvg`. The whole contrast-checker grid
  copies too (`colorUtils.contrastGridToSvg` → `pairCardSvg` cells — every
  passing pairing in the same 3-column grid, grouped under a tier header and
  each card badged with its level, group `id="<fg>-on-<bg>"`). The shared
  `clipboard.copySvg` helper writes the markup under **both** `text/plain` and
  `image/svg+xml` in one `ClipboardItem` (Figma-in-browser pastes the SVG from
  `text/plain` on canvas; the desktop app / other tools read the
  `image/svg+xml` blob), falling back to plain text where `ClipboardItem` is
  unavailable.
- **Slug** — the export-safe form of a scale's `name`
  (`colorUtils.slugify`), de-duped across scales by `colorUtils.uniqueSlugs`
  (collisions get `-2`, `-3`…). Exported CSS variables are
  `--<slug>-<shade>`. The export builders and
  [ContrastChecker](./src/components/ContrastChecker.tsx) labels both go
  through `uniqueSlugs` so naming stays consistent. (This replaced the old positional
  `color1`/`color2` naming.) The Markdown export uses the human `name`
  (capitalized) for section headings rather than the slug. When de-duping
  renames a scale, its name input shows the resolved slug (e.g. `blue-2`) while
  idle (via `ColorInput`'s `exportSlug` prop) so the real exported name is
  visible; focusing the field reveals the editable name and selects it, so a
  rename starts fresh instead of inheriting the `-2`.
- **Shade** — one step on a scale, keyed by `shadeNumbers` `50 100 200 300 400
  500 600 700 800 900`. **500 is the unmodified base color.** The ramp is built
  in OKLCH: lighter shades step the lightness up, darker shades step it down,
  holding the base's hue (see "How shades are generated").
- **Contrast picker** — [ContrastChecker](./src/components/ContrastChecker.tsx)
  is a *pick-a-background → legible-foregrounds* flow (not a full pairings
  table). Results are the shades scoring ≥3:1 against the chosen background,
  grouped by tier. Contrast is symmetric, so foreground/background only matters
  for the preview, not the ratio. A **Copy grid SVG** button (in the
  chosen-background header) copies the entire result grid as one SVG
  (`colorUtils.contrastGridToSvg`) for pasting into Figma — same layout,
  tier-grouped, each card badged with its level (the AA Large cards use the
  larger/bold sample to match the on-screen preview).
- **Contrast levels** — `AAA` (≥7:1), `AA` (≥4.5:1), `AA Large` (≥3.1:1). The
  table only lists pairs ≥3:1; anything lower is dropped, not shown as "Fail".
- **Vision simulation (CVD)** — the global bar's **Vision** panel
  ([GlobalBar](./src/components/GlobalBar.tsx)) simulates color blindness
  **page-wide**. It toggles a `cvd-<mode>` class on `<body>`; a global
  (`is:global`) CSS rule in [Layout](./src/layouts/Layout.astro) then applies
  the matching SVG `feColorMatrix` filter (defined there too) to `main` +
  `footer`. The bar's host is a sibling of those, so the bar and its panels
  stay unfiltered. Modes: `protanopia`, `deuteranopia`, `tritanopia`,
  `achromatopsia` — one active at a time; re-clicking the active one, "Back to
  full color", or the × on the bar's chip clears it. While one is on, the
  bar shows it as an accent chip, so a closed panel can't leave the page
  tinted without saying so. There's no "normal" option — that's just the
  unfiltered default.
- **Global bar** — [GlobalBar](./src/components/GlobalBar.tsx), the strip
  along the bottom. It is part of the `DesignSystemApp` island (it needs the
  history, the viewport, and the prefix) but renders through `createPortal`
  into `#app-bar` in [index.astro](./src/pages/index.astro), outside
  `<main>`: a fixed element inside a filtered one would be both tinted and
  positioned against `main`. The host is styled as the empty strip, so it
  shows from first paint and hydration fills it. Left to right: **Undo /
  Redo** (also Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z or Ctrl+Y, except while
  typing in a text field, where the browser's own text undo wins), the
  **status** line (`role='status'`: "Saved" once an autosave lands, "Not
  saved in this browser" if localStorage throws, or a 5s notice such as
  "Removed blue" / "Undone"), the two **global fields** — **Screen
  widths** (Mobile / Desktop, accessible names "Mobile width" / "Desktop
  width"; each refuses a width that can't work — mobile at or past
  desktop, or too narrow for the grid's columns, `screenWidthProblem` —
  and says why in the status line while it's typed, since the bar has no
  room for a note under each field) and **Variable prefix** — then the vision chip, **Vision**, and
  **Share** (copies the URL). No Export or other jump: navigating is the
  top nav's job. The fields sit in the bar, labelled in place: they used
  to live behind a **Settings** popover, and users couldn't tell what
  "Settings" was for. From `lg:` the bar is one row; below that the fields
  wrap to a row (or, on phones, two) of their own, and the body's bottom
  padding (`pb-36 md:pb-28 lg:pb-16` in Layout) grows to match — an e2e
  test holds the bar inside that padding at five widths. Button labels
  show from `xl:`; below that the buttons are icons with the label as
  their accessible name. Vision is a native **popover** (`popover='auto'`
  + `popoverTarget`): top layer, Esc and click-outside to close, no
  positioning library. **Never put a
  display utility (`flex`, `grid`, `block`) on a popover element itself**:
  it outranks the UA's `display: none` for a closed popover, so it would
  never close — lay it out on an inner wrapper. The bar is **static and
  dark in both schemes** (`bar` / `bar-ink` / `bar-muted` / `bar-line` /
  `bar-hover`, plus `bar-edge` for its field borders at 3:1, all pinned in
  theme.test.ts): it rode `black-500`, which turned it into a cream strip
  in dark mode. The Vision popover uses the page's own surface tokens.
- **Undo history** — [history.ts](./src/utils/history.ts) holds the rules
  as pure transitions and [useUndoHistory](./src/hooks/useUndoHistory.ts)
  wires them to `DesignSystemApp`'s snapshot (every section, plus the
  variable prefix). Every snapshot change is a
  step, except that edits within `COALESCE_MS` (600ms) of the last merge into
  one — typing "120" or dragging a picker is one undo. Undo/redo write the
  stored snapshot back through `applySnapshot`; the hook recognizes the
  value coming back (same slices by reference) and doesn't record it. A
  shared link loads through `resetTo`, so it's the starting point rather
  than something to undo back past; the restore banner's Restore is a normal,
  undoable edit. **Remove** and **Reset palette** don't ask first — they post
  a bar notice (`ColorSection`'s `onNotice`) and Undo brings it back.
- **Format vs. color format** — *format* is which code file (`css`,
  `markdown` — one row each in the export list, with no picker between
  them); *color format* is the value encoding (`hex`, `hsl`, `rgb`,
  the **CSS color values** select in the CSS row, local state in
  `ExportSection`), which applies to the CSS only — the style guide's color
  tables are a fixed Hex + HSL + Dark. The Figma tokens always use a fixed DTCG color object. Markdown and
  tokens build from raw-hex shade data, not the `convertColor` pipeline the
  code formats use. The tokens are W3C Design Tokens (**DTCG 2025.10**),
  keyed by the de-duped slug: each `$value` is a color *object*
  (`colorUtils.hexToDtcgColor` → `{ colorSpace: 'srgb', components, alpha, hex }`,
  components normalized 0..1 at 6 decimals), which is what Figma's native
  variables importer expects — a bare hex string is the old style and no longer
  imports. The Prism language is `css` or `markdown` by format.
- **Fluid values as tokens** — DTCG 2025.10 requires a `dimension` `$value` to
  be an **object**, `{ value: <number>, unit: 'px' | 'rem' }` — never a string.
  A `clamp()` therefore has no representation as a dimension token (one number,
  one unit), and Figma variables have no viewport concept to bind it to either.
  So the Type and Space tools' `toTokens` flatten each fluid value to its two
  viewport anchors under top-level **`min`** and **`max`** groups — mirroring
  the color tool's `light`/`dark` groups — which `systemTokenFiles` then
  ships as the Responsive collection's **Mobile** and **Desktop** modes (see
  **Figma-ready token files**). The engine-level group names stay
  `min`/`max`; only what Figma and the page show is Mobile/Desktop.
  `typeScale.remDimension(px)` (+ the `DimensionToken` type) builds the
  object and is shared by both engines; `grid.columns` stays `$type: 'number'`,
  which is already spec-valid. The `clamp()` strings live only in the CSS,
  which is where they're actually consumable.
- **Figma-ready token files** — Figma imports **one JSON file per variable
  mode** (drop the files into a new collection and each becomes a mode, or
  "Import mode" on an existing one), so a single merged file can only ever
  land as nested groups inside one mode. `systemExport.systemTokenFiles`
  therefore splits the merged tree by top-level group, as
  `FIGMA_COLLECTIONS` maps it: **Color** (`light` → Light, `dark` → Dark),
  **Responsive** (`min` → Mobile, `max` → Desktop), and **Base** — everything
  left over (radius, border, or the prefix group wrapping them) as
  its one mode, Default. Files are named `<Collection>-<Mode>.json` (the
  naming Figma's own import prompt shows) and sit in a folder per collection
  inside the `.zip`. Figma's docs don't say how a mode gets its name on
  import; check one real import before building on the names. There is no
  JSON preview on the page — the files are for the importer.
  The importer also takes only part of DTCG, so `figmaReady` reshapes the
  tree before splitting: `dimension` rem → **px** (×16). Figma has no
  variable type for `shadow` (`FIGMA_UNSUPPORTED`), so those are dropped,
  along with any group left empty by the pruning. The CSS keeps the rem
  values — this shaping is for the token files alone.
  What's dropped is carried into Figma by **Copy shadows** instead
  (`foundations.foundationsToSvg` → `clipboard.copySvg`): the five elevation
  levels per mode drawn on their own surface with the shadows as stacked
  `<feDropShadow>` primitives (Figma imports those as drop-shadow effects, so
  "Create style from selection" makes a matching effect style). Layers are
  `id`-named to match the tokens (`elevation-3-dark`).
- **Snippet download** — everything downloads through
  `download.downloadFile` (a Blob URL + synthetic `<a download>`, no
  backend; the MIME type comes from the extension). Each code row has
  **Preview / Copy / Download**, and each file saves under its real
  extension so it drops straight into a codebase — `design-system.css`
  and `design-system.md` (`ExportSection`'s
  `CODE_FILES`). The Figma variables are one **Download .zip**,
  `design-system-figma.zip`: `zip.zipFiles`, a hand-rolled store-only
  writer, because firing five downloads from one click made Chrome ask to
  allow multiple files and left five loose files to sort. (Per-mode buttons
  came and went: five extra buttons for the rare "update one mode" case,
  which the zip's files cover.)
  Token files are `.json` because Figma's importer filters its file picker
  to `.json` (this reverses the earlier `.txt`-only decision from issue
  #46, which predated the Figma-targeted shaping).
- **Dark mode in exports** — the dark ramp is the light ramp **mirrored**
  (`colorUtils.mirrorHexes` — 50↔900, 100↔800, …), so light tints become dark
  and vice versa, keeping hue/chroma. Where each format puts it: `cssDark` →
  `:root` plus a `@media (prefers-color-scheme: dark) { :root { … } }` override;
  `markdown` → a **Dark** column in the per-color table; `tokens` →
  top-level `light` and `dark` groups, each `{ slug: { shade: { $type, $value } } }`.
- **Single-page architecture** — the suite is ONE route (`/`) and ONE React
  island ([DesignSystemApp](./src/components/DesignSystemApp.tsx)) that owns
  every section's state and composes the five sections (`#colors`, `#type`,
  `#space`, `#foundations`, `#export` — each a `scroll-mt-xl` wrapper div).
  The sticky [SiteNav](./src/components/SiteNav.astro) scrolls to sections
  with JS (`scrollIntoView`) — NEVER by setting `location.hash`, which
  carries the design-system state — and highlights the current section via
  IntersectionObserver (`aria-current` + a scoped CSS rule). The old routes
  (`/type`, `/space`, `/foundations`, `/export`) are redirect stubs
  (`location.replace('/?go=<section>' + location.hash)`) that keep their OG
  cards for old social shares; the island scrolls to `?go=` on mount and
  strips the query.
- **State sharing** — the whole system (plus the variable prefix) is one
  string, [systemLink.ts](./src/utils/systemLink.ts)'s `encodeSystem` /
  `decodeSystem`, held by both the URL hash and the autosave. **Format 3**
  (since 2026-11-28) is `v=3` followed by named fields, each omitted while it
  matches the default. A left-out field means its default, so **changing a
  default is a new version**: format 3 is format 2's fields over the
  Material 3 defaults (see **Defaults**), and a `v=2` link still reads over
  the defaults it was written against (`DEFAULT_TYPE_BEFORE_M3`,
  `DEFAULT_SPACE_BEFORE_M3`, `DEFAULT_FOUNDATIONS_BEFORE_M3`), as do links
  and autosaves from before format 2. "Only the defaults" is judged against
  a link's own version's defaults too, so an untouched old save still
  doesn't raise the restore banner. The fields: `colors` (`name:HEX,…`, via
  `colorUtils.encodePalette`), `screens`, `prefix`, `body`, `ratio`,
  `steps`, `space`, `container`, `gutter`, `columns`, `column-round`,
  `space-sizes`, `one-up-pairs` (`on`/`off`), `pairs` (the custom ones,
  `from:to,…`, checked against the link's own sizes, so it's read after
  `space-sizes`), `details` (the detail parts that are on, `radii,borders`,
  or `none`; left out while all three are), `radius`, `radii`, `border`,
  `borders`, `shadow-intensity`, `shadow-color` (light,dark),
  `elevation-background`, `elevation-foreground` (the preview's colors,
  light,dark, each a palette shade as `scale-shade` or `auto` — not
  picked, so the most neutral scale — as in `0-700,auto`, checked against
  the link's own palette, so read after `colors`); the ladders are
  `name:multiplier,…` (`ladder.encodeLadder`), all or nothing. A field
  can also be read-only, kept for links from before it was replaced:
  `border-sizes` (a count of the seven border sizes, from the first
  format-2 links) still reads, before `borders`, which wins. Pairs are `mobile,desktop`. So an untouched system is the
  empty string, a small edit is a short readable link, and a new field —
  phase 3's ladders — is one more name that older links simply lack (it
  keeps its default). `v` changes only when an existing field's meaning
  does; a version the page doesn't know decodes to null. Each field
  validates on its own (finite, non-negative numbers, then the engine's
  `saneTypeConfig` / `saneGrid` / `saneFoundations` clamps), so one bad
  field keeps its default and the rest still load; values are URI-decoded
  first, for links a chat app percent-encoded. A string with **no `v`** is
  the format before it: one positional segment per section
  (`#p=…&t=…&s=…&f=…`) read by the engines' legacy decoders
  (`decodePalette`, `decodeConfig`, `decodeSpaceGrid`, `decodeFoundations`
  — their encoders are gone), with each segment's own screen widths
  unified (type's win, then space's). An old link loads, then the URL
  moves to format 3 on the next render, with the old defaults it relied on
  spelled out as fields (`body=18,20&steps=5,2&space=16,20&radius=8&…`), so
  it keeps opening the same. `decodeSystem` returns null for a
  string holding nothing valid *or only the defaults* — there's nothing to
  load, and nothing to offer to restore. The `useHashSync` hook does mount
  read → `hydrated` ref gate → `replaceState` live-sync, and **writes
  nothing until the value actually changes** (a `lastSynced` baseline
  seeded on mount): a mount-time `replaceState` would abort an in-flight
  nav click — so a fresh page keeps a clean URL until the first edit. The
  autosave is one localStorage key (`STORAGE_KEY`,
  `designer-utils:system`, same write-on-change semantics via
  `useAutosave`); it is **not** auto-restored, but when the URL carries no
  state and `readSavedSystem` finds a non-default save, a banner offers to
  restore it (read in a lazy initializer). Before format 2 each section
  saved under its own key; `readSavedSystem` reads those only while the new
  key has never been written. Shared scales load with `nameEdited: false`
  (the shared name is shown, but recoloring re-derives it from the hue until
  the recipient types one).
- **Defaults** — follow **Material 3** (2026-11-28) where the tool can
  express it, read from Google's own token source (Jetpack Compose's
  `TypeScaleTokens` and `ShapeTokens`). **Type:** a 16px body (Material's
  body large) at ratio 1.2 on mobile, 7 steps up and 2 down — Material's
  scale isn't one ratio, but this lands close to its 11–57px (13, 16, 23,
  28, 33 … 57px against 14, 16, 24, 28, 32 … 57px); desktop grows to a
  20px body at 1.25. **Space:** an 8px unit on mobile, 32px on desktop,
  and an 8px mobile gutter (32px on desktop) — a review's call over
  Material's 16px unit and 16px gutter (2026-11-29). **Corners:** Material's scale exactly (see
  **Foundations**). Material keeps one size on every screen; this tool
  always grows from mobile to desktop (see **Shared viewport**), so desktop
  is the user's call, made here. Borders and elevation have no Material
  scale to follow and are unchanged.
- **Type Scale** — the type section
  ([TypeSection](./src/components/TypeSection.tsx) at `#type`). Math lives in
  [typeScale.ts](./src/utils/typeScale.ts) (the engine, mirroring
  `colorUtils`): `generateTypeScale(config)` builds each step
  (`size = fontSize × ratio^step` at each viewport), `toCss` emits the `:root`
  block of `--step-N: clamp(...)` custom properties, and `clampFor` builds the
  Utopia-style `clamp(min, intercept + slopeVw, max)` (slope/intercept of the
  line through the two viewport anchors; px→rem at 16px). `NAMED_RATIOS` /
  `ratioName` back the modular-scale picker (Minor Third, etc.). The section
  is controlled (`TypeScaleConfig` + onChange from `DesignSystemApp`; the
  viewport anchors come from the **shared viewport** control) and has a
  preview-viewport slider that renders each step at its interpolated px size
  (`sizeAtViewport`). The slider's draggable
  handle is a device icon (`deviceForWidth`: mobile <768, tablet <1024,
  laptop ≥1024) — a transparent native range input over a custom thick track,
  with the icon overlaid at the value position (so it stays
  accessible/keyboard-operable). Output matches utopia.fyi for the same
  inputs. Engine emitters (consumed by the Export section): `toCss`
  (`--step-N` clamps), `typeTokensObject`
  (DTCG `font-size` dimensions under `min`/`max` — see **Fluid values as
  tokens**). In the link it's the `body`, `ratio`, and `steps` fields;
  `decodeConfig` still reads the pre-format-2 `t=` segment (eight
  comma-joined numbers).
  **Font picking was removed (2026-11-28)** — heading/body/mono stacks,
  Google Fonts, a custom stylesheet URL, and weights — because it wasn't
  helping the main job (set up the system, import it into Figma, drop the
  CSS into a codebase), and exporting stacks nobody chose put
  `system-ui` variables in Figma. It lives in git history if it comes back.
  Links and autosaves from that era carried `|heading|body|mono|url` after
  the numbers: `decodeConfig` ignores those parts, and since an untouched
  one decodes to the defaults, it doesn't raise the restore banner.
- **Shared viewport** — ONE viewport range control (the **Screen widths**
  fields in the bar) drives every fluid scale. The anchors still live inside
  `TypeScaleConfig`, `SpaceConfig`, and `GridConfig` (the engines need them
  there) but are only ever written together by
  `DesignSystemApp.setViewport`, so they can't drift. The link carries them
  once (`screens`); an old link carried them in each segment, and the
  legacy reader unifies them (a type segment's anchors win, then space's)
  — a legacy single-tool link therefore sets the viewport for the whole
  page. The type/space sections show the current anchors in their
  legends and hints (`Desktop (1440px)`, "Grows to this by 1440px") but have
  no viewport inputs of their own. The control itself is labeled **Mobile
  width** / **Desktop width**. **Type and space are always fluid**: showing
  how the system scales from mobile to desktop is the point of the tool, so
  every scale keeps a mobile and a desktop value and exports as two modes.
  An on/off toggle for a fixed scale was built and turned down (PLAN.md,
  Decisions).
- **Space & Grid** — the space section
  ([SpaceSection](./src/components/SpaceSection.tsx) at `#space`). Math lives
  in [spaceScale.ts](./src/utils/spaceScale.ts), which
  **reuses `typeScale`'s `clampFor`/`pxToRem`/`round`** so all the fluid math is
  in one place. **Sizes:** `SpaceConfig.sizes` is a ladder (see
  **Ladders**), the T-shirt 3xs–3xl preset by default (multipliers
  0.25–6), or the same multipliers numbered 1–24 (4px steps, Tailwind's
  way); `generateSpaceSizes` = `base × multiplier`, fluid between the
  viewports, in ladder order and under the ladder's names. With the
  default `@min` base 8 mobile is 2 4 6 8 12 16 24 32 48 (the quarter
  steps, 3xs and xs, fall off the 4px grid at 2px and 6px), and the
  `@max` base 32 makes desktop 8 … 192, on Material 3's 4px grid. (The
  mobile unit was 16px, Material's grid at every size, until a review set
  it to 8px; the desktop unit was 32px, twice that, and stayed.) **Pairs:** each clamps from
  one size's `@min` to another's `@max` and is named `from-to` (its
  variable, `--space-s-l`). The one-up pairs (each size to the next, in
  ladder order) are a toggle, `oneUpPairs`; `customPairs` are the user's
  own `{ from, to }`, picked on the canvas (To from the sizes above From)
  and listed after the one-up ones, each with a remove button — the CSS
  heads the two groups separately. `pairSpecs` resolves both (dropping a
  custom pair that repeats a one-up one); `generateSpacePairs` measures
  them and leaves out any whose name a size already has, a safety net:
  the size editor refuses a pair's name (`nameCheck`) and the adder a
  size's. Custom pairs name their sizes, so `pairsAfterLadderChange`
  carries them through a ladder edit: a rename (same position, new name —
  a preset swap renames every size) is followed, a removed size takes its
  pairs with it. **Grid:** `columnWidth = (container − (cols+1)
  gutters) / cols` (one gutter of inline padding each side + between columns);
  `computeGrid` returns the `@min`/`@max` container/gutter/column, with optional
  `@min`-column rounding (up/down). A container fills its screen up to the
  max width, so on each screen it's the narrower of the two: it is never
  drawn (or exported) wider than its screen. **The grid fields refuse what
  can't be drawn** and say why (`Field`'s `check`): a max content width
  wider than the desktop screen (`containerProblem`), and gutters or a
  column count that leave less than a pixel per column on either screen
  (`gridRoomProblem`). The screen widths can still leave such a grid (or
  an old link can), so the rail shows that problem as a note too, and the
  diagram draws empty columns rather than negative widths.
  `gutterClampFor` is the fluid gutter.
  **Engine emitters** (consumed by the Export section): `toCss` → `--space-*`
  + the grid `:root` plus `.u-container`/`.u-grid` (all prefix-aware);
  `spaceTokensObject` → DTCG
  under `space`/`grid` groups, see **Fluid values as tokens**. The base is
  labeled **Space unit · mobile / desktop**; its hint and the size table's
  multiplier column name whichever size is 1× (`s`, or `4` when
  numbered). The size table on the canvas is the `LadderEditor`. The grid's
  canvas draws both screens' grids to ONE scale (`ColumnDiagram`: the wider
  container is full width, so mobile shows as narrow as it really is), with
  solid columns as tall bars and hatched gutters at each edge and between
  columns, a key, and the numbers in each caption (`12 × 68.67px · gutter
  32px`) — which replaced the separate container/gutter/column table.
  Preview swatches, bars, and columns (and the radii) draw in the site's
  **accent** yellow, outlined in `black-400` with the gutters hatched in
  it (`previewStyles`: `PREVIEW_SHAPE`, `GUTTER_HATCH`): yellow alone is
  about 1.2:1 on the light canvas, and the outline clears 3:1 in both
  schemes. They drew in the first color scale until a review asked for the
  accent — a red brand scale turned every preview red. Size rows show px
  and rem. In the link it's the `space`, `container`, `gutter`, `columns`,
  and `column-round` fields; `decodeSpaceGrid` still reads the
  pre-format-2 `s=` segment (ten numbers, one of them a column max width
  the grid never used — gone from `GridConfig`). Output matches utopia.fyi
  for the same inputs.

- **Foundations** — the section the page calls **Details** (renamed at a
  review; the id, the code, and the `/foundations` redirect keep the old
  name) ([FoundationsSection](./src/components/FoundationsSection.tsx) at
  `#foundations`). Math lives in [foundations.ts](./src/utils/foundations.ts)
  (the engine, mirroring the others). **Every part is optional**: each has
  an **Include** switch (`radiiOn` / `bordersOn` / `elevationOn`; the
  link's `details` field), and a part that's off is left out of the CSS,
  the tokens (Base loses it, and goes when all are off — the export's
  Variables row then says two collections), the style guide and its
  example, and the Figma shadows paste (the Shadows row goes with
  elevation). Off, a part shows only its heading and the switch; the
  section heading stays with the first part, on or off. Three parts,
  each with controls + live preview: **corner radii** (`radii`, a ladder of multiples of the
  base radius between two fixed ends every system has, `none` = 0 and
  `full` = 9999px — `RADIUS_ENDS`, which a stop can't be named; presets
  **Material 3** xs–xl, the default — 1, 2, 3, 4, and 7 times a 4px base:
  4 8 12 16 28 — and **Extended** xs–3xl, which adds Material 3
  Expressive's two largest corners, 32 and 48; Expressive's 20px "large
  increased" has no T-shirt name between lg and xl), **border widths** (`borders`, a
  ladder of multiples of the base width; presets Three s–l, the default,
  and Seven s–4xl — the old "How many sizes" count became the ladder's
  length, and `bordersFromCount` turns an old link's count into the first
  N of the seven), **elevation** (5 levels, each a key +
  ambient shadow pair; fixed geometry, opacity scaled by one shared intensity
  control, and **a shadow color per color mode** — `shadowColor` for light,
  `shadowColorDark` for dark — each pickable from **EVERY shade of every live
  scale** (the `palette` prop from `DesignSystemApp`) through `ColorPick`:
  a `PalettePicker` button showing the current tint (the shade it is, or
  its hex) that opens a compact grid **floating over the preview**, a row
  per scale from 50 to 900, the hovered shade named under it; below the
  swatches a **Custom** row (a native picker and a `HexInput`) takes any
  other color, black included — the default, and not a palette shade.
  (The swatches first unfolded in place, a labeled row per scale, behind
  a per-mode toggle; a review called that "too much space" and
  "overwhelming": it pushed the preview down by most of its height. There
  is deliberately no black swatch or preset among them: users read one as
  the current-color readout and reported it "didn't update".) Each mode
  is a `role='group'` named by its Light/Dark h4. Larger preview cards with more room around them,
  since a tint at 8–25% alpha only shows across a wide shadow. The two tints are
  independent (both default to black, so a system that wants one tint just
  sets both the same). Beside each mode's shadow sit its **Background**
  (the panel) and **Foreground** (the five cards the shadows lift), each a
  **palette shade** (`ShadeRef`, a scale's position and a shade number —
  `elevationBackground` / `…Dark`, `elevationForeground` / `…Dark`),
  picked from the same floating grid, each mode on its own; the cards'
  numbers take black or white, whichever reads
  (`colorUtils.readableTextColor`, as the palette's swatches do). **Until
  one is picked (null), `surfaceShades` takes the palette's most neutral
  scale** (`mostNeutralScale`: the least OKLCH chroma at its base) at
  `SURFACE_DEFAULTS` — light: 100 behind, 50 cards; dark: 900 behind, 800
  cards, a raised surface lit a step lighter — because a surface is
  usually a neutral and the first scale is usually the brand color:
  defaulting to the first scale drew a red brand's panels red. Being a
  reference, a pick follows the palette — recolor the scale and the
  preview follows; a scale that's gone goes back to the neutral. (They
  were a hex per mode until a review asked that they come from the
  palette, "that's the whole point"; then one pick for both modes shown
  as its dark-mode mirror, with a Text color and cards in the background,
  until the next asked for each mode's own and for the cards to be the
  foreground.) Each mode is one group — its label and its three colors,
  then its panel — while the rail keeps the intensity, which applies to
  both. The preview colors aren't exported, but the link keeps them; the
  site's fixed `preview-*` panel tokens are gone. (The pickers sat in the
  rail, apart from what they colored, until a review asked for them in
  the card.) The dark variant also raises opacity ×1.8 — shadows need more
  contrast on dark surfaces). **Motion** (durations and easings) was
  dropped 2026-11-28, as not doing much good yet: gone from the page, the
  CSS, the tokens, and the Figma paste. Engine emitters (consumed by the
  Export section): `toCss` (`:root` plus a dark elevation override) and
  `foundationsTokensObject` (DTCG: px dimensions, `shadow` composites under
  `light`/`dark`), each leaving out the parts that are off. In the link
  it's the `details`, `radius`, `radii`, `border`, `borders`,
  `shadow-intensity`, and `shadow-color` fields (plus the read-only
  `border-sizes`).
  `decodeFoundations` still reads every pre-format-2 `f=` segment,
  ignoring what the system no longer has: 6 parts (four numbers, the light
  shadow hex, then the dark one — the last written), 9 parts (three
  durations between the numbers and hexes), 8 parts (the same, before a
  dark tint — dark falls back to the light hex, so those links render as
  they used to), and the legacy 10-part one that carried font stacks. An
  untouched 9-part autosave decodes to the defaults, so it doesn't raise
  the restore banner.
- **Ladders** — [ladder.ts](./src/utils/ladder.ts): a scale's named
  sizes, each `{ name, multiplier }` × that scale's base, in order. Space
  sizes, radii, and border widths each keep one in their config, edited in
  place on the canvas by [LadderEditor](./src/components/LadderEditor.tsx)
  (the table *is* the preview, so a row and its result are one line, not a
  list in the rail and a copy beside it). **Names** go through
  `typeScale.sanitizeName` (what a variable name can hold) and
  `nameProblem` (empty, already used, or a fixed row's): the field shows
  what's typed, commits only a name that passes, says why in a note when
  it can't, and snaps back on blur. **Adding** happens at the ends only
  (`addSmaller` / `addLarger`): the new stop keeps the ladder's own step
  (×1.5 at the top of the space scale), rounded to a whole multiple when
  the two stops it steps from are whole — so a ladder on a 4px base stays
  on the 4px grid (Material 3's corners go 28 → 48, not the ×1.75 step's
  49) — and takes the next
  T-shirt name (`3xl` → `4xl`, `sm` → `xs`), the next number on a
  numbered ladder (`24` → `36`), or a free `size-N`; nothing goes below a
  0× stop. There's no insert-in-the-middle. **A ladder can't be pushed past
  what makes sense**: a multiplier field (`StopMultiplier`) commits only a
  value between its neighbours ("Not larger than …" / "Not smaller than
  …") and not under the ladder's **floor** — the least a stop can come to
  on its base (`stopFloorProblem`): `SPACE_FLOOR` and `RADIUS_FLOOR` 1px,
  `BORDER_FLOOR` a 0.5px hairline. "Add smaller" stops before the floor
  (it used to halve a border down to 0px), and a base field refuses a base
  that would take the smallest stop under it (`baseFloorProblem`). The last
  stop can't be removed. Rows are keyed by position, so each field
  resyncs to its row when a stop is added above it. **Presets** are a
  menu above the table, showing **Custom** once the ladder matches none.
  At most `MAX_STOPS` (16). The notes' words are `black-400` (the
  `notice` red only makes AA as text on the canvas); the state is the
  notice-colored icon and field border, pinned at 3:1. The table is
  `table-fixed`, so on a phone the value columns share what the fields
  leave and the swatches shrink (rem readouts show from `sm:`).
- **Unified system export** — THE export surface, the last section
  ([ExportSection.tsx](./src/components/ExportSection.tsx) over
  [systemExport.ts](./src/utils/systemExport.ts)); no other section has an
  export block. Merges the **live state of every section** (the `SystemState`
  prop from `DesignSystemApp` — no localStorage indirection; edits above show
  up instantly) into one CSS block, a Markdown style guide, and a set of
  DTCG files (`systemCss`/`systemMarkdown`/`systemTokenFiles`).
  The CSS takes the hex/HSL/RGB color format.
  **The style guide** documents the whole system, in page order: color
  (`paletteMarkdown`), type (`typeMarkdown`), space and its pairs
  (`spaceMarkdown`), the layout grid (`gridMarkdown`), radii, border widths,
  and elevation (`foundationsMarkdown`) — each a table of variables and
  their values (mobile and desktop for what grows) — then **Using it**, a
  CSS card built from the system's own names (the unit size and the one
  above it, the middle radius, the first border, the first scale's ends),
  so the example never names a variable the CSS doesn't define; a unit
  test holds every variable the guide names to one in the CSS. Each engine
  writes its own section, the way it writes its own CSS, with
  `markdown.ts`'s `table` / `code` / `blocks`. Elevation lists its
  variables, not its values: a shadow's CSS doesn't say what it looks
  like.
  **Token mode strategy:** `mergeGroups` deep-merges the per-engine token
  objects one group level deep, so e.g. color's `light` and elevation's
  `light` share one group (and prefix groups merge instead of clobbering).
  Top-level `light`/`dark` hold the theme-dependent layers, `min`/`max` the
  viewport-dependent ones, and the static layers (radius, border)
  sit alongside them — then `systemTokenFiles` splits that tree into
  one file per Figma mode, because the importer takes one file at a time (see
  **Figma-ready token files**).
- **Variable prefix** — one optional prefix, typed into the bar
  (`typeScale.sanitizeName` makes it slug-safe; the field keeps the typed
  draft, so a trailing hyphen can be typed on the way to `brand-co`), held
  by `DesignSystemApp` as part of the snapshot, and shared by For Figma and
  For code. Since format 2 the link and the autosave carry it (`prefix=`),
  so a teammate who opens a link exports the same names, and undo covers
  it like any other edit. The CSS prepends it to every variable
  (`--brand-blue-500`, `--brand-step-0`, `--brand-space-s`,
  `--brand-radius-md`); the DTCG format nests a
  `<prefix>` group inside each mode group (paths like
  `light.brand.blue.500`). Engines take it as a trailing `prefix` param
  (`typeScale.withPrefix` builds the `brand-` fragment); the Markdown style
  guide names the variables with it, as the CSS defines them.
- **Site dark mode** — a `prefers-color-scheme: dark` block in
  [global.css](./src/styles/global.css) remaps the theme tokens: cream
  surfaces go dark, the black ink ramp goes light (so `bg-black-500` +
  `text-cream-100` pairings invert together), yellow darkens to keep its
  light-text pairings legible, and the badge/feedback accents
  (`green-200/600/800`, `blue-100`, `red-700`) get dark-legible overrides.
  **Static tokens that never flip:** `accent`/`accent-ink` (see below), the
  brand `blue-*` ramp, `red-50/500`, `code-bg`/`code-fg` (the export
  terminal). (The elevation preview's light and dark panels were fixed
  `preview-*` tokens; they take the user's own colors now.) No `.dark` class, no toggle — the
  OS preference decides, so **both schemes are live for real visitors even
  though there's no in-app switch**. CVD filters apply on top unchanged.
- **Interaction accent** — `--color-accent` (`#FFDA47`, the favicon's yellow)
  with `--color-accent-ink` (`#060404`) is the highlight behind a hovered or
  active control: the primary and terminal buttons, the vision chip, the
  nav's current section, the preview slider's fill. Both are **static on purpose**. The pair used to be
  `bg-yellow-500` + `text-black-500`, and since both of those flip, the
  hovered buttons landed at 3.06:1 in dark mode. Pinning the pair keeps the
  highlight reading as a highlight in both schemes at 14.97:1, and makes the
  brand yellow one fixed value rather than a ramp step. The `yellow-*` ramp
  is still the ramp — badges and fills use it.
  The **focus ring is `blue-600`**, not `blue-500`: `blue-500` only managed
  2.96:1 on `cream-100` in light mode, under WCAG 2.1 SC 1.4.11's 3:1 for
  non-text UI. `blue-600` is the one step that clears it in both schemes
  (4.51 light / 3.93 dark). [tests/unit/theme.test.ts](./tests/unit/theme.test.ts)
  parses `global.css` and holds these ratios, so a token edit that breaks
  them fails the unit suite.
- **Typography** — three faces, three jobs. **Prose** runs in the system UI
  stack (`--font-sans`, zero download); Ubuntu Mono as the body read as a
  terminal and was half of why the site felt over the top. **Values** —
  hex, px/rem readouts, ratios, number and hex inputs, CSS — run in **Ubuntu
  Mono** via `font-mono`, so anything you'd paste into code looks like code
  (prose and token *names* stay sans). **Headings, labels, and buttons** run
  in **Roboto Condensed**: h1/h2 at 900 and uppercase, h3 at 700 in sentence
  case (the h3 weight is set in global.css, since that unlayered rule
  outranks a `font-*` utility). Use `SectionHeading` / `SubHeading` rather
  than hand-rolled heading classes, so the hierarchy stays one size apart.
  `text-wrap: balance` is for headings only; paragraphs use `pretty`.
  **A digit in a circle** (the step numbers, in the nav and the headings)
  goes in a `trim-to-caps` block (global.css: `text-box: trim-both cap
  alphabetic`), so centering the box centers the digit rather than the
  font's ascent and descent, which sat it 0.65–0.75px high; and with no
  letter-spacing, which the h2's tracking pushed half a pixel right. An
  e2e test measures each digit's ink against its circle.
  Ubuntu Mono ships as two *static* files declared under one
  `UbuntuMono` family at their real weights (400 and 700), so `font-bold`
  picks the Bold file. They were previously declared `font-weight: 100 900`
  each, which tells the browser a single face covers the range and suppresses
  synthetic bolding — every `font-bold` rendered at regular weight. Roboto
  Condensed genuinely *is* variable, so its range is accurate. Tailwind's
  `--font-mono` is pointed at `UbuntuMono`, so `font-mono` lands on our face
  instead of falling through to the system mono stack.
  All three faces are **`.woff2`** in [public/fonts/](./public/fonts/) (735KB
  of TTF became 329KB). There's no conversion step in the build — the files
  are converted once and committed, so nothing is added to `package.json`;
  re-convert with `fontTools` in a throwaway venv if a face is ever replaced.
- **Semantic color roles** — the `@theme` ramps are the palette; a second
  layer names the *job* a color does, so a component says what it means and
  each scheme's value is decided in one place instead of inside a class
  string. `success` / `success-soft` / `success-line` (the Copied! chip),
  `danger` / `danger-ink` (the destructive hover fill, static), `notice`
  (warning body text), and `tier-aaa` / `tier-aa` / `tier-aa-large` (the
  contrast badges, which ride a flipping fill so their `text-black-400` can
  stay put). Only these roles are remapped for dark — the green/blue/red
  ramps behind them are static, so a role just points at a different step.
  **Green is the project's own ramp** (`generateShades('#2E9E5B')`, the same
  dogfooding as blue): the feedback states used to borrow Tailwind's default
  green, which meant the palette didn't own its most common state and the
  dark block had to patch a framework's values. Every pair is pinned at AAA
  (3:1 for lines) in both schemes by
  [tests/unit/theme.test.ts](./tests/unit/theme.test.ts) — **add a role there
  when you add one here.**

---

## Rules for Claude (summary)

- Do NOT add features, services, or dependencies not asked for. No color
  libraries — the math is intentionally hand-written in `colorUtils.ts`.
- Keep all color/contrast logic in `colorUtils.ts`; keep section components
  presentational with state owned by `DesignSystemApp.tsx`.
- Use existing `@theme` tokens; add to `@theme` before hardcoding values. No
  `tailwind.config` file.
- Always create a new branch; never work on `main`.
- Run `npm run build`, `npm run typecheck` (the build does NOT type-check; use
  the script, not a bare `tsc` — see **Commands**), and `npm test` (unit +
  e2e) before calling a change complete.
- **Never start, restart, or kill the user's dev server** (and never
  `taskkill node.exe`) to take screenshots or for any other reason, unless the
  user asks or grants permission. The user runs their own dev server — rely on
  them for visual feedback; describe the change and ask them to confirm.
- Never add AI co-author trailers.
- Commit after checks pass, but never push — the user opens the PR after review.
- When in doubt about architecture, re-read this file.
