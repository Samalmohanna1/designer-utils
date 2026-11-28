// Fluid space + grid math, mirroring Utopia's Space and Grid calculators.
// Sizes are baseSize × multiplier, fluid between two viewports via clamp().
// Reuses the type tool's clamp/rounding so all the fluid math lives in one
// place (see typeScale.ts). The one place space/grid logic lives.

import {
	clampFor,
	pxToRem,
	remDimension,
	round,
	withPrefix,
	type DimensionToken,
} from './typeScale.ts'
import type { Ladder, LadderPreset } from './ladder.ts'

export interface SpaceConfig {
	minViewport: number // px
	maxViewport: number // px
	minBase: number // base space at the min viewport (px)
	maxBase: number // base space at the max viewport (px)
	sizes: Ladder // each size is base × its multiplier
}

// Two namings of the same multipliers. With an 8pt base (16) they land on a
// 4/8pt grid: 4 8 12 16 24 32 48 64 96 — and the numbered names count those
// 4px steps, the way Tailwind's spacing does.
export const SPACE_PRESETS: readonly LadderPreset[] = [
	{
		name: 'T-shirt (3xs–3xl)',
		stops: [
			{ name: '3xs', multiplier: 0.25 },
			{ name: '2xs', multiplier: 0.5 },
			{ name: 'xs', multiplier: 0.75 },
			{ name: 's', multiplier: 1 },
			{ name: 'm', multiplier: 1.5 },
			{ name: 'l', multiplier: 2 },
			{ name: 'xl', multiplier: 3 },
			{ name: '2xl', multiplier: 4 },
			{ name: '3xl', multiplier: 6 },
		],
	},
	{
		name: 'Numbered (1–24)',
		stops: [
			{ name: '1', multiplier: 0.25 },
			{ name: '2', multiplier: 0.5 },
			{ name: '3', multiplier: 0.75 },
			{ name: '4', multiplier: 1 },
			{ name: '6', multiplier: 1.5 },
			{ name: '8', multiplier: 2 },
			{ name: '12', multiplier: 3 },
			{ name: '16', multiplier: 4 },
			{ name: '24', multiplier: 6 },
		],
	},
]

// 8pt-grid defaults (viewport 320–1440 per the project default) — also the
// fallback the unified system export uses when the tool has no saved state.
export const DEFAULT_SPACE: SpaceConfig = {
	minViewport: 320,
	maxViewport: 1440,
	minBase: 16,
	maxBase: 20,
	sizes: SPACE_PRESETS[0].stops,
}

export interface SpaceSize {
	label: string
	multiplier: number // × the base (the `s` size)
	minSize: number // px at minViewport
	maxSize: number // px at maxViewport
	clamp: string
}

export interface SpacePair {
	label: string // e.g. `2xs-xs`
	from: string
	to: string
	minSize: number // the smaller size's @min
	maxSize: number // the larger size's @max
	clamp: string
}

// Every size as { label, multiplier, min px, max px, clamp() }.
export const generateSpaceSizes = (config: SpaceConfig): SpaceSize[] => {
	const { minViewport, maxViewport, minBase, maxBase } = config
	return config.sizes.map(({ name, multiplier }) => {
		const minSize = minBase * multiplier
		const maxSize = maxBase * multiplier
		return {
			label: name,
			multiplier,
			minSize,
			maxSize,
			clamp: clampFor(minSize, maxSize, minViewport, maxViewport),
		}
	})
}

// One-up pairs (3xs-2xs, 2xs-xs, …), in ladder order: fluid from the smaller
// size's @min to the larger size's @max, so spacing grows a notch as the
// viewport widens.
export const generateSpacePairs = (config: SpaceConfig): SpacePair[] => {
	const sizes = generateSpaceSizes(config)
	const pairs: SpacePair[] = []
	for (let i = 0; i < sizes.length - 1; i++) {
		const a = sizes[i]
		const b = sizes[i + 1]
		pairs.push({
			label: `${a.label}-${b.label}`,
			from: a.label,
			to: b.label,
			minSize: a.minSize,
			maxSize: b.maxSize,
			clamp: clampFor(
				a.minSize,
				b.maxSize,
				config.minViewport,
				config.maxViewport
			),
		})
	}
	return pairs
}

// --- Grid ---

export interface GridConfig {
	minViewport: number
	maxViewport: number
	containerMax: number // max container width (px)
	minGutter: number // gutter at the min viewport (px)
	maxGutter: number // gutter at the max viewport (px)
	columns: number
	roundMinColumn: 'none' | 'up' | 'down'
}

export const DEFAULT_GRID: GridConfig = {
	minViewport: 320,
	maxViewport: 1440,
	containerMax: 1240,
	minGutter: 16,
	maxGutter: 32,
	columns: 12,
	roundMinColumn: 'none',
}

// A column's width at a viewport: (container - (cols+1) gutters) / cols. The
// container has one gutter of inline padding each side, plus gutters between
// columns — so (columns + 1) gutters total. @min may be fractional, hence the
// optional rounding (Utopia rounds the @min column up/down for whole pixels).
export const columnWidth = (
	container: number,
	gutter: number,
	columns: number
): number => (container - (columns + 1) * gutter) / columns

export interface GridResult {
	minContainer: number
	maxContainer: number
	minGutter: number
	maxGutter: number
	minColumn: number
	maxColumn: number
	minColumnRounded: number // after roundMinColumn
	columns: number
}

export const computeGrid = (config: GridConfig): GridResult => {
	const {
		minViewport,
		containerMax,
		minGutter,
		maxGutter,
		columns,
		roundMinColumn,
	} = config
	// At @min the container is the min viewport; at @max it's the container max.
	const minContainer = minViewport
	const maxContainer = containerMax
	const minColumn = columnWidth(minContainer, minGutter, columns)
	const maxColumn = columnWidth(maxContainer, maxGutter, columns)
	const minColumnRounded =
		roundMinColumn === 'up'
			? Math.ceil(minColumn)
			: roundMinColumn === 'down'
				? Math.floor(minColumn)
				: minColumn
	return {
		minContainer,
		maxContainer,
		minGutter,
		maxGutter,
		minColumn,
		maxColumn,
		minColumnRounded,
		columns,
	}
}

// --- Exports (CSS / Design Tokens), matching the type tool ---

const spaceVarLines = (
	sizes: SpaceSize[],
	pairs: SpacePair[],
	prefix: string
): string => {
	const sizeLines = sizes.map((s) => `  --${prefix}-${s.label}: ${s.clamp};`)
	const pairLines = pairs.map((p) => `  --${prefix}-${p.label}: ${p.clamp};`)
	return [
		...sizeLines,
		'',
		'  /* One-up pairs */',
		...pairLines,
	].join('\n')
}

// :root custom properties for the space scale, plus the grid block.
export const toCss = (
	sizes: SpaceSize[],
	pairs: SpacePair[],
	grid: GridResult,
	gutterClamp: string,
	prefix = ''
): string => {
	const p = withPrefix(prefix)
	const space = `:root {\n${spaceVarLines(sizes, pairs, `${p}space`)}\n}`
	const gridBlock =
		`:root {\n` +
		`  --${p}grid-max-width: ${pxToRem(grid.maxContainer)};\n` +
		`  --${p}grid-gutter: ${gutterClamp};\n` +
		`  --${p}grid-columns: ${grid.columns};\n` +
		`}\n\n` +
		`.u-container {\n` +
		`  max-width: var(--${p}grid-max-width);\n` +
		`  padding-inline: var(--${p}grid-gutter);\n` +
		`  margin-inline: auto;\n` +
		`}\n\n` +
		`.u-grid {\n` +
		`  display: grid;\n` +
		`  gap: var(--${p}grid-gutter);\n` +
		`}`
	return `${space}\n\n${gridBlock}`
}

// W3C Design Tokens (DTCG 2025.10). A dimension token holds a single number +
// unit, so the fluid clamp()s flatten to their two anchors as `min` and `max`
// groups — see typeScale's toTokens for the reasoning. Each group carries the
// space scale and the grid values at that viewport. A prefix nests one group
// level inside each mode (min.<prefix>.space…).
export const spaceTokensObject = (
	sizes: SpaceSize[],
	pairs: SpacePair[],
	grid: GridResult,
	prefix = ''
): Record<string, unknown> => {
	const spaceGroup = (anchor: 'minSize' | 'maxSize') => {
		const space: Record<string, DimensionToken> = {}
		for (const s of sizes) space[s.label] = remDimension(s[anchor])
		for (const p of pairs) space[p.label] = remDimension(p[anchor])
		return space
	}
	const gridGroup = (container: number, gutter: number) => ({
		'max-width': remDimension(container),
		gutter: remDimension(gutter),
		columns: { $type: 'number' as const, $value: grid.columns },
	})
	const mode = (space: Record<string, DimensionToken>, gridValues: object) =>
		prefix
			? { [prefix]: { space, grid: gridValues } }
			: { space, grid: gridValues }
	return {
		min: mode(
			spaceGroup('minSize'),
			gridGroup(grid.minContainer, grid.minGutter)
		),
		max: mode(
			spaceGroup('maxSize'),
			gridGroup(grid.maxContainer, grid.maxGutter)
		),
	}
}

export const toTokens = (
	sizes: SpaceSize[],
	pairs: SpacePair[],
	grid: GridResult,
	prefix = ''
): string => JSON.stringify(spaceTokensObject(sizes, pairs, grid, prefix), null, 2)

// The gutter is itself a fluid value (min gutter -> max gutter), reused by the
// grid CSS and the preview.
export const gutterClampFor = (config: GridConfig): string =>
	clampFor(
		config.minGutter,
		config.maxGutter,
		config.minViewport,
		config.maxViewport
	)

// px formatted for display, trimming trailing zeros (e.g. "7.17px", "60px").
export const px = (n: number): string => `${round(n, 2)}px`

export const ROUND_MODES: readonly GridConfig['roundMinColumn'][] = [
	'none',
	'up',
	'down',
]

// What a link can't be trusted with: a grid needs a whole number of
// columns, at least one.
export const saneGrid = (grid: GridConfig): GridConfig => ({
	...grid,
	columns: Math.max(1, Math.round(grid.columns)),
})

// --- Links from before format 2 ---
// Share links and autosaves are written by utils/systemLink now. Before
// that, space + grid were ten comma-separated numbers: the screen widths,
// the space unit at each, the container, the gutter at each, a column max
// width the grid never used (skipped), the column count, and a rounding
// code (0 none, 1 up, 2 down). Malformed input decodes to null so the
// caller falls back to the default.

export const decodeSpaceGrid = (
	encoded: string
): { space: SpaceConfig; grid: GridConfig } | null => {
	if (!encoded) return null
	const p = encoded.split(',').map((x) => parseFloat(x.trim()))
	if (p.length !== 10 || p.some((n) => !Number.isFinite(n))) return null
	const [minV, maxV, minB, maxB, cMax, minG, maxG, , cols, roundCode] = p
	const space: SpaceConfig = {
		minViewport: minV,
		maxViewport: maxV,
		minBase: minB,
		maxBase: maxB,
		sizes: DEFAULT_SPACE.sizes,
	}
	const grid = saneGrid({
		minViewport: minV,
		maxViewport: maxV,
		containerMax: cMax,
		minGutter: minG,
		maxGutter: maxG,
		columns: cols,
		roundMinColumn: ROUND_MODES[roundCode] ?? 'none',
	})
	return { space, grid }
}
