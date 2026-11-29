// Fluid type-scale math. A scale is anchored by two viewports: at minViewport
// the font is minFontSize and steps grow by minRatio per step; at maxViewport
// the font is maxFontSize and steps grow by maxRatio. Each step's size fluidly
// interpolates between the two via a CSS clamp(). Pure functions, no DOM — the
// one place type-scale logic lives (mirrors colorUtils for color).

import { blocks, code, table } from './markdown.ts'

export interface TypeScaleConfig {
	minViewport: number // px
	maxViewport: number // px
	minFontSize: number // px (at step 0)
	maxFontSize: number // px (at step 0)
	minRatio: number // multiplier per step at the min viewport
	maxRatio: number // multiplier per step at the max viewport
	stepsUp: number // how many steps above 0
	stepsDown: number // how many steps below 0
}

// The defaults follow Material 3, whose body text is 16px. Its type scale
// isn't one ratio, but 16px at 1.2 lands close to it (13, 16, 23, 28,
// 33 … 57px against Material's 14, 16, 24, 28, 32 … 57px), and 7 steps up
// and 2 down cover its 11–57px range. Material keeps one size on every
// screen; here desktop grows to a 20px body at 1.25. Viewport 320–1440 is
// the suite-wide default.
export const DEFAULT_TYPE_CONFIG: TypeScaleConfig = {
	minViewport: 320,
	maxViewport: 1440,
	minFontSize: 16,
	maxFontSize: 20,
	minRatio: 1.2,
	maxRatio: 1.25,
	stepsUp: 7,
	stepsDown: 2,
}

// The defaults before they moved to Material 3 (2026-11-28). A link or
// autosave written then left out whatever matched these, so that's what
// its missing values mean.
export const DEFAULT_TYPE_BEFORE_M3: TypeScaleConfig = {
	...DEFAULT_TYPE_CONFIG,
	minFontSize: 18,
	stepsUp: 5,
}

export interface TypeStep {
	step: number // …, -1, 0, 1, …
	minSize: number // px at minViewport
	maxSize: number // px at maxViewport
	clamp: string // the CSS clamp() expression
}

const REM = 16

// Trim trailing zeros from a fixed-precision number (1.2500 -> 1.25, 1.0 -> 1).
// Exported so the space/grid engine shares the same rounding + clamp math.
export const round = (n: number, places = 4): string => {
	const v = Number(n.toFixed(places))
	return String(v)
}

export const pxToRem = (px: number): string => `${round(px / REM)}rem`

// A DTCG 2025.10 dimension token. The spec requires $value to be an object of
// one number + one unit — never a string — which is why a clamp() can't be a
// dimension token at all (see toTokens). Shared with the space/grid engine.
export interface DimensionToken {
	$type: 'dimension'
	$value: { value: number; unit: 'rem' }
}

export const remDimension = (px: number): DimensionToken => ({
	$type: 'dimension',
	$value: { value: Number((px / REM).toFixed(4)), unit: 'rem' },
})

// Common modular-scale ratios, for a labeled picker. Value is the multiplier.
export const NAMED_RATIOS: { value: number; label: string }[] = [
	{ value: 1.067, label: 'Minor Second' },
	{ value: 1.125, label: 'Major Second' },
	{ value: 1.2, label: 'Minor Third' },
	{ value: 1.25, label: 'Major Third' },
	{ value: 1.333, label: 'Perfect Fourth' },
	{ value: 1.414, label: 'Augmented Fourth' },
	{ value: 1.5, label: 'Perfect Fifth' },
	{ value: 1.618, label: 'Golden Ratio' },
]

// The name for a ratio if it matches a common one (within rounding), else ''.
export const ratioName = (ratio: number): string =>
	NAMED_RATIOS.find((r) => Math.abs(r.value - ratio) < 0.001)?.label ?? ''

// Build the clamp() for a step given its min/max px sizes across the viewports.
// slope/intercept are the line through (minViewport, minSize) and
// (maxViewport, maxSize); the preferred term is intercept + slope*100vw, fenced
// by the min/max sizes. Guards a zero viewport span (returns a fixed size).
// Exported so the space/grid engine reuses the exact same fluid formula.
export const clampFor = (
	minSize: number,
	maxSize: number,
	minViewport: number,
	maxViewport: number
): string => {
	const lo = Math.min(minSize, maxSize)
	const hi = Math.max(minSize, maxSize)
	if (maxViewport === minViewport) return pxToRem(minSize)

	const slope = (maxSize - minSize) / (maxViewport - minViewport)
	const intercept = minSize - slope * minViewport
	const vw = round(slope * 100)
	const interceptRem = pxToRem(intercept)
	// `intercept + 0vw` would be a constant; keep the vw term for clarity.
	const preferred = `${interceptRem} + ${vw}vw`
	return `clamp(${pxToRem(lo)}, ${preferred}, ${pxToRem(hi)})`
}

// The full ordered list of steps (lowest to highest) for a config.
export const generateTypeScale = (config: TypeScaleConfig): TypeStep[] => {
	const {
		minViewport,
		maxViewport,
		minFontSize,
		maxFontSize,
		minRatio,
		maxRatio,
		stepsUp,
		stepsDown,
	} = config

	const steps: TypeStep[] = []
	for (let step = stepsUp; step >= -stepsDown; step--) {
		const minSize = minFontSize * Math.pow(minRatio, step)
		const maxSize = maxFontSize * Math.pow(maxRatio, step)
		steps.push({
			step,
			minSize,
			maxSize,
			clamp: clampFor(minSize, maxSize, minViewport, maxViewport),
		})
	}
	return steps
}

// An optional user namespace ahead of a variable name: '' stays '', 'brand'
// becomes 'brand-'. Shared by every export builder in the suite.
export const withPrefix = (prefix: string): string =>
	prefix ? `${prefix}-` : ''

// Export-safe form of a typed (or linked) name — the variable prefix, a
// ladder stop: lowercase letters, digits, and inner hyphens.
export const sanitizeName = (raw: string): string =>
	raw
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/^-+|-+$/g, '')

// The CSS :root block: one custom property per step (`--step-0`; with a
// prefix, `--brand-step-0`; negative steps read `--step--1`, Utopia's
// convention).
export const toCss = (steps: TypeStep[], prefix = ''): string => {
	const p = withPrefix(prefix)
	const lines = steps.map((s) => `  --${p}step-${s.step}: ${s.clamp};`)
	return `:root {\n${lines.join('\n')}\n}`
}

// W3C Design Tokens (DTCG 2025.10). A dimension token holds a single number +
// unit, so a fluid clamp() has no representation — and Figma variables have no
// viewport concept either. The scale therefore flattens to its two anchors as
// `min` and `max` groups, which import as Figma modes (mirroring the color
// tool's light/dark groups). Steps are keyed `step-N` (negatives as `step--1`).
export const typeTokensObject = (
	steps: TypeStep[],
	prefix = ''
): Record<string, unknown> => {
	const min: Record<string, DimensionToken> = {}
	const max: Record<string, DimensionToken> = {}
	for (const s of steps) {
		min[`step-${s.step}`] = remDimension(s.minSize)
		max[`step-${s.step}`] = remDimension(s.maxSize)
	}
	const group = (g: Record<string, DimensionToken>) =>
		prefix ? { [prefix]: { 'font-size': g } } : { 'font-size': g }
	return { min: group(min), max: group(max) }
}

export const toTokens = (steps: TypeStep[], prefix = ''): string =>
	JSON.stringify(typeTokensObject(steps, prefix), null, 2)

// The style guide's type section: what the scale is built from, then each
// step's variable and its size on each screen.
export const typeMarkdown = (config: TypeScaleConfig, prefix = ''): string => {
	const p = withPrefix(prefix)
	const ratio = (r: number) => {
		const name = ratioName(r)
		return name ? `${r} (${name})` : String(r)
	}
	const px = (n: number) => `${round(n, 2)}px`
	return blocks(
		'## Type',
		`A modular scale: step 0 is the body size, and each step up ` +
			`multiplies it by the ratio. On mobile the body is ` +
			`${px(config.minFontSize)} with a ratio of ${ratio(config.minRatio)}; ` +
			`on desktop, ${px(config.maxFontSize)} and ${ratio(config.maxRatio)}.`,
		table(
			['Step', 'Variable', 'Mobile', 'Desktop'],
			generateTypeScale(config).map((s) => [
				String(s.step),
				code(`--${p}step-${s.step}`),
				px(s.minSize),
				px(s.maxSize),
			]),
			[0, 2, 3]
		)
	)
}

// The px size at an arbitrary viewport width, for the live preview. Linearly
// interpolates between the two anchors and clamps to the min/max bounds.
export const sizeAtViewport = (
	step: TypeStep,
	viewport: number,
	config: TypeScaleConfig
): number => {
	const { minViewport, maxViewport } = config
	const lo = Math.min(step.minSize, step.maxSize)
	const hi = Math.max(step.minSize, step.maxSize)
	if (maxViewport === minViewport) return step.minSize
	const t = (viewport - minViewport) / (maxViewport - minViewport)
	const raw = step.minSize + (step.maxSize - step.minSize) * t
	return Math.min(Math.max(raw, lo), hi)
}

// What a link can't be trusted with: a ratio below 1 or a fractional or
// negative step count would break the scale.
export const saneTypeConfig = (config: TypeScaleConfig): TypeScaleConfig => ({
	...config,
	minRatio: Math.max(1, config.minRatio),
	maxRatio: Math.max(1, config.maxRatio),
	stepsUp: Math.max(0, Math.round(config.stepsUp)),
	stepsDown: Math.max(0, Math.round(config.stepsDown)),
})

// --- Links from before format 2 ---
// Share links and autosaves are written by utils/systemLink now. Before
// that, the type section was eight comma-joined numbers:
// `320,1440,18,20,1.2,1.25,5,2`. Links from when the tool also picked fonts
// carry `|heading|body|mono|url` after the numbers; those parts are ignored,
// so the links still open with their scale intact.

const CONFIG_ORDER = [
	'minViewport',
	'maxViewport',
	'minFontSize',
	'maxFontSize',
	'minRatio',
	'maxRatio',
	'stepsUp',
	'stepsDown',
] as const

// Parses the encoded string back into a config. Returns null if the numeric
// block doesn't hold all eight finite numbers, so the caller can fall back
// to a default.
export const decodeConfig = (encoded: string): TypeScaleConfig | null => {
	if (!encoded) return null
	const [numericBlock] = encoded.split('|')
	const parts = numericBlock.split(',').map((p) => parseFloat(p.trim()))
	if (parts.length !== CONFIG_ORDER.length || parts.some((n) => !Number.isFinite(n))) {
		return null
	}
	const [
		minViewport,
		maxViewport,
		minFontSize,
		maxFontSize,
		minRatio,
		maxRatio,
		stepsUp,
		stepsDown,
	] = parts
	return saneTypeConfig({
		minViewport,
		maxViewport,
		minFontSize,
		maxFontSize,
		minRatio,
		maxRatio,
		stepsUp,
		stepsDown,
	})
}
