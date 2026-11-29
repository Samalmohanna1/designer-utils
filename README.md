![Color Scale Generator](public/og-image.png)

# Color Scale Generator

A web-based tool for building accessible color palettes and exporting them as
ready-to-paste code. Enter one or more base colors, get a perceptually even
10-shade ramp for each, check WCAG contrast across every shade, and export to
your design system — or copy the swatches straight into Figma as vector. Part of
the **Designer Utils / MYOL Creative** suite.

Live at **<https://tools.myol-creative.com/>**. No backend — a fully static
Astro site; all math runs in the browser.

The suite is a **one-stop shop for design-system foundations**, all on **one
page**: a sticky nav jumps between the sections, one viewport range drives
every fluid scale, and the Export section turns the live state into Figma
variables, a CSS file, and a Markdown style guide:

- **Color Scales** — everything below.
- **Type Scales** — set a body size and modular-scale ratio for mobile and
  desktop, and preview every step at any screen width in between. The
  defaults start from Material 3: a 16px body on mobile, 20px on desktop.
- **Space & Grid** — a fluid spacing scale and a matching column grid, with
  px and rem readouts. The sizes are yours to name and size: T-shirt 3xs–3xl
  on an 8px mobile unit and 32px desktop one by default (or numbered 1–24), with sizes added at either
  end, renamed, re-sized, or removed right in the table. Pairs grow from one
  size on mobile to a larger one on desktop: every size to the next one up
  (a toggle), plus any pairs you add yourself.
- **Details** — the rest of the token layers, each one optional (switch
  off what your system doesn't use, and it leaves every export): corner
  radii and border widths, each an editable ladder like the spacing (radii
  always keep `none` and `full`), and a 5-level elevation ramp where light
  and dark each take their own shadow color from any shade of your
  palette (or any hex), previewed per mode on a background and cards
  from your palette (its most neutral colors until you pick).
- **Export** — your whole system, live as you edit, as a list of files.
  **For Figma:** variable files for Figma's native importer, one `.json` per
  mode, in one `.zip`. **For code:** CSS + dark mode and a Markdown style
  guide of the whole system, each with Preview / Copy / Download.

Everything you set, the variable prefix included, lives in the URL hash
(`#v=3&colors=…&screens=…&prefix=…`: named fields, defaults left out), so a
shared link reopens your exact system; older links (`#p=…&t=…`, and the
per-tool `/type#t=…`) still open.
The nav along the top jumps between sections; a bar along the bottom holds
the tools that aren't any one section's: undo/redo, the saved state, the
screen widths and variable prefix (labelled fields, right in the bar), vision
simulation, and Share. The site follows your OS light/dark preference.

## ✨ Features

### 🎨 Color scale generation

-   Enter any base hex; it expands into a 10-step shade ramp (50–900).
-   Ramps are built in **OKLCH** (a perceptual color space) so steps are visually
    even and hue stays stable across the ramp. The base color you enter is always
    the **500** swatch; out-of-gamut targets are gamut-mapped (chroma reduced,
    hue preserved) rather than clamped.
-   Multiple scales at once. Name them yourself or let them auto-name from the
    hue (e.g. `blue`); reorder with up/down; bulk-create by pasting a hex list.
-   Click any swatch to copy its hex.

### ♿ WCAG accessibility checking

-   Pick a background; the tool lists every shade across every scale that's
    legible on it (contrast ≥ 3:1), grouped by tier:
    -   **AAA** — 7:1, passes at any text size
    -   **AA** — 4.5:1, body text at 16px+
    -   **AA Large** — 3:1, large text only (24px, or 18.66px bold)
-   Each result shows a live preview, the pairing name, and the exact ratio.

### 🖼 Copy to Figma as SVG

-   **Copy a scale**, **the whole palette**, or **the entire contrast grid** as
    an SVG of named, editable rectangles. It's written to the clipboard as
    vector, so pasting into Figma (or any vector tool) gives `id`-named layers
    (`blue-500`, `blue-50-on-blue-900`, …) — no rebuilding swatches by hand.

### 📋 Export

One **Export** section for the whole suite, live from everything you set
above it: a list of files, grouped by where they're going. The variable
prefix (e.g. `--brand-blue-500`) is typed into the bar.

**For Figma** — W3C Design Tokens (DTCG 2025.10) shaped for Figma's native
variable importer. Figma reads one file per mode, so the system ships as
three collections:

| Collection | Modes | Holds |
| --- | --- | --- |
| Color | Light, Dark | every shade of every scale |
| Responsive | Mobile, Desktop | type sizes, space, the grid |
| Base | Default | radii, border widths |

**Download .zip** saves one archive with a folder per collection
(`Color/Color-Light.json`, …). In
Figma, create a collection with the folder's name and drag its files in —
each file becomes a mode — or right-click an existing mode and choose
*Import mode*. Sizes are converted to px for the importer; the CSS keeps
rem.

Figma has no variable type for **shadows**, so those are left out of the
files. **Copy shadows** puts them on your clipboard as named layers
instead: paste, select an elevation card, and *Create style from
selection* gives you a matching effect style.

**For code** — each file can be previewed, copied, or downloaded under its
real extension:

-   **CSS** — `:root` variables plus a `prefers-color-scheme: dark` block
    with the ramp mirrored.
-   **Style guide** — Markdown: every variable and its values, layer by
    layer — color (a Hex + HSL table per scale with a Dark column and WCAG
    text-on-white/black notes), type, space and its pairs, the grid, radii,
    border widths, and elevation — and an example card built from your
    own variable names.

The CSS row also picks how colors are written: **Hex**, **HSL**, or **RGB**.

### 🔗 Share, save & undo

-   Your whole system, and the variable prefix, lives in the URL hash
    (`#v=3&colors=…&prefix=…&ratio=…`: one named field per setting you
    changed), so editing updates the link live and a shared link reopens
    the exact state, names included. **Share** in the bar copies it. The
    same string is autosaved to `localStorage` (the bar says **Saved**) —
    come back later and the tool offers to restore your last session.
    Links and saves from before this format still open.
-   **Undo / Redo** in the bar, or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z, step
    through every change on the page. Quick runs of edits (typing a value,
    dragging a color picker) undo as one step. Removing a color or resetting
    the palette doesn't ask first: the bar says what happened, and Undo
    brings it back.

### 👁 Vision simulation

-   **Vision** in the bar simulates color blindness **page-wide** —
    protanopia, deuteranopia, tritanopia, achromatopsia — so you can
    sanity-check the whole palette as different viewers see it. While one is
    on, the bar shows it as a chip you can dismiss.

## 🚀 Getting started

Use it online at **<https://tools.myol-creative.com/>**, or run it locally.

### Local development

```bash
npm install
npm run dev      # dev server at http://localhost:4321
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Astro dev server at `http://localhost:4321`. |
| `npm run build` | Static production build. |
| `npm run preview` | Serve the built output locally. |
| `npm run typecheck` | Strict type check (the build alone doesn't type-check). |
| `npm test` | Unit tests, then the end-to-end suite. |
| `npm run test:unit` | Engine unit tests only (Node's built-in runner, no browser). |
| `npm run test:e2e` | End-to-end suite only (Playwright). Prefix `E2E_PORT=4399` if another app is already on port 4321. |

## 🛠 Built with

-   **Astro 7** — static site generation (Node 22.12+)
-   **React 19** — the interactive island (`client:load`)
-   **TypeScript** — strict throughout
-   **Tailwind CSS 4** — CSS-first theming (no `tailwind.config`)
-   **Prism.js** — syntax highlighting in the export block
-   **Playwright** — end-to-end tests

All color and contrast math is hand-written in `src/utils/colorUtils.ts` — no
color library, on purpose. See [CLAUDE.md](./CLAUDE.md) for architecture and
conventions, and [PLAN.md](./PLAN.md) for tracked follow-up work.

## 🚢 Deploy

The site is static and tracks `main` — merge a PR and production rebuilds at
<https://tools.myol-creative.com/>.

## 🐛 Issues & feedback

Found a bug or have a feature request? Please
[open an issue](https://github.com/Samalmohanna1/designer-utils/issues) on GitHub.

---

Made with ❤️ for accessible web design
