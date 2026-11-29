// Fluid space + grid math, mirroring Utopia's Space and Grid calculators.
// Sizes are baseSize × multiplier, fluid between two viewports via clamp().
// Reuses the type tool's clamp/rounding so all the fluid math lives in one
// place (see typeScale.ts). The one place space/grid logic lives.

import {
	clampFor,
	pxToRem,
	remDimension,
	round,
	sanitizeName,
	withPrefix,
	type DimensionToken,
} from './typeScale.ts'
import type { Ladder, LadderPreset } from './ladder.ts'
import { blocks, code, table } from './markdown.ts'

// A pair the user added, by the names of its two sizes.
export interface PairSpec {
	from: string
	to: string
}

export interface SpaceConfig {
	minViewport: number // px
	maxViewport: number // px
	minBase: number // base space at the min viewport (px)
	maxBase: number // base space at the max viewport (px)
	sizes: Ladder // each size is base × its multiplier
	oneUpPairs: boolean // pair every size with the next one up
	customPairs: readonly PairSpec[]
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

// Material 3's 4px grid on both screens (viewport 320–1440, the project
// default): 4 8 12 16 24 32 48 64 96 on mobile, and twice that on
// desktop. With the 0.25× size, a desktop unit stays on the grid only at
// a multiple of 16, so it's the mobile unit or double it.
export const DEFAULT_SPACE: SpaceConfig = {
	minViewport: 320,
	maxViewport: 1440,
	minBase: 8,
	maxBase: 32,
	sizes: SPACE_PRESETS[0].stops,
	oneUpPairs: true,
	customPairs: [],
}

// The defaults before they moved to Material 3 (2026-11-28): what a link
// from then means when it leaves the space unit out.
export const DEFAULT_SPACE_BEFORE_M3: SpaceConfig = {
	...DEFAULT_SPACE,
	minBase: 16,
	maxBase: 20,
}

// The smallest a space size can come to: under a pixel draws as nothing.
export const SPACE_FLOOR = 1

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
	minSize: number // the from size's @min
	maxSize: number // the to size's @max
	clamp: string
	custom: boolean // added by the user, rather than one of the one-up pairs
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

// --- Pairs ---
// A pair is fluid from one size's @min to another's @max, so spacing opens
// up more than the scale alone as the viewport widens. The one-up pairs
// (3xs-2xs, 2xs-xs, …, in ladder order) are a toggle; the user's own pairs
// come after them. Each is named `from-to`, which is its variable.

export const pairLabel = (pair: PairSpec): string => `${pair.from}-${pair.to}`

// Every pair the config asks for whose sizes exist, one per name (a custom
// pair that repeats a one-up pair is the one-up pair). Names aren't yet
// checked against the sizes' — see generateSpacePairs.
export const pairSpecs = (
	config: SpaceConfig
): (PairSpec & { custom: boolean })[] => {
	const names = config.sizes.map((s) => s.name)
	const oneUp = config.oneUpPairs
		? names.slice(1).map((to, i) => ({ from: names[i], to, custom: false }))
		: []
	const custom = config.customPairs
		.filter((p) => names.includes(p.from) && names.includes(p.to))
		.map((p) => ({ ...p, custom: true }))
	const seen = new Set<string>()
	return [...oneUp, ...custom].filter((p) => {
		const label = pairLabel(p)
		if (seen.has(label)) return false
		seen.add(label)
		return true
	})
}

// The pairs, measured. A pair whose name a size already has is left out —
// both would be --space-s-m — though the editors refuse to make one.
export const generateSpacePairs = (config: SpaceConfig): SpacePair[] => {
	const sizes = new Map(generateSpaceSizes(config).map((s) => [s.label, s]))
	return pairSpecs(config).flatMap((p) => {
		const label = pairLabel(p)
		const a = sizes.get(p.from)
		const b = sizes.get(p.to)
		if (!a || !b || sizes.has(label)) return []
		return [
			{
				label,
				from: p.from,
				to: p.to,
				minSize: a.minSize,
				maxSize: b.maxSize,
				clamp: clampFor(
					a.minSize,
					b.maxSize,
					config.minViewport,
					config.maxViewport
				),
				custom: p.custom,
			},
		]
	})
}

// Custom pairs name their sizes, so when the ladder changes they follow a
// rename (the same position under a new name — a preset swap is a rename
// of every size) and go with a size that's removed.
export const pairsAfterLadderChange = (
	before: Ladder,
	after: Ladder,
	pairs: readonly PairSpec[]
): PairSpec[] => {
	const renamed = new Map(
		before.length === after.length
			? before.map((s, i) => [s.name, after[i].name])
			: []
	)
	const names = new Set(after.map((s) => s.name))
	return pairs
		.map((p) => ({
			from: renamed.get(p.from) ?? p.from,
			to: renamed.get(p.to) ?? p.to,
		}))
		.filter((p) => names.has(p.from) && names.has(p.to))
}

// The custom pairs in a link: `from:to,…`.
export const encodePairs = (pairs: readonly PairSpec[]): string =>
	pairs.map((p) => `${p.from}:${p.to}`).join(',')

export const MAX_CUSTOM_PAIRS = 16

// Null unless every pair names two different sizes of `sizes`, none
// repeats, and there are at most MAX_CUSTOM_PAIRS: all or nothing, like a
// ladder.
export const decodePairs = (raw: string, sizes: Ladder): PairSpec[] | null => {
	const names = sizes.map((s) => s.name)
	const parts = raw.split(',')
	if (parts.length > MAX_CUSTOM_PAIRS) return null
	const pairs: PairSpec[] = []
	for (const part of parts) {
		const ends = part.split(':')
		if (ends.length !== 2) return null
		const [from, to] = ends.map(sanitizeName)
		if (from === to || !names.includes(from) || !names.includes(to)) return null
		if (pairs.some((p) => p.from === from && p.to === to)) return null
		pairs.push({ from, to })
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
	minGutter: 8,
	maxGutter: 32,
	columns: 12,
	roundMinColumn: 'none',
}

// The grid's defaults before format 3, which moved the mobile gutter from
// 16px to 8px: what a format-2 link means when it leaves the gutter out.
export const DEFAULT_GRID_BEFORE_M3: GridConfig = {
	...DEFAULT_GRID,
	minGutter: 16,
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
		maxViewport,
		containerMax,
		minGutter,
		maxGutter,
		columns,
		roundMinColumn,
	} = config
	// The container fills the screen up to its max width, so on each screen
	// it's whichever is narrower: a 1456px max on a 1440px desktop is 1440.
	const minContainer = Math.min(minViewport, containerMax)
	const maxContainer = Math.min(maxViewport, containerMax)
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
	const line = (v: { label: string; clamp: string }) =>
		`  --${prefix}-${v.label}: ${v.clamp};`
	const group = (title: string, members: SpacePair[]) =>
		members.length > 0 ? ['', `  /* ${title} */`, ...members.map(line)] : []
	return [
		...sizes.map(line),
		...group('One-up pairs', pairs.filter((p) => !p.custom)),
		...group('Custom pairs', pairs.filter((p) => p.custom)),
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

// The style guide's space section: each size's variable, multiplier, and
// value on each screen, then the pairs (when there are any).
export const spaceMarkdown = (config: SpaceConfig, prefix = ''): string => {
	const p = withPrefix(prefix)
	const unit = config.sizes.find((s) => s.multiplier === 1)?.name
	const pairs = generateSpacePairs(config)
	return blocks(
		'## Space',
		`Every size is a multiple of the space unit${unit ? ` (${code(unit)})` : ''}: ` +
			`${px(config.minBase)} on mobile, ${px(config.maxBase)} on desktop.`,
		table(
			['Size', 'Variable', `× ${unit ?? 'unit'}`, 'Mobile', 'Desktop'],
			generateSpaceSizes(config).map((s) => [
				s.label,
				code(`--${p}space-${s.label}`),
				String(s.multiplier),
				px(s.minSize),
				px(s.maxSize),
			]),
			[2, 3, 4]
		),
		pairs.length > 0
			? blocks(
					'### Pairs',
					'Each pair grows from one size on mobile to a larger one on ' +
						'desktop, for spacing that should open up more than the ' +
						'scale alone, like section padding.',
					table(
						['Pair', 'Variable', 'Mobile', 'Desktop'],
						pairs.map((pair) => [
							`${pair.from} → ${pair.to}`,
							code(`--${p}space-${pair.label}`),
							px(pair.minSize),
							px(pair.maxSize),
						]),
						[2, 3]
					)
				)
			: ''
	)
}

// The style guide's grid section: its measures on each screen, and the
// variables and classes the CSS gives it.
export const gridMarkdown = (config: GridConfig, prefix = ''): string => {
	const p = withPrefix(prefix)
	const grid = computeGrid(config)
	const rounded = config.roundMinColumn !== 'none'
	return blocks(
		'## Layout grid',
		`${grid.columns} columns, with a gutter between them and at each ` +
			`edge. The container grows to ${px(grid.maxContainer)} at most.` +
			(rounded
				? ` The mobile column is rounded ${config.roundMinColumn} to whole pixels.`
				: ''),
		table(
			['', 'Mobile', 'Desktop'],
			[
				['Container', px(grid.minContainer), px(grid.maxContainer)],
				['Gutter', px(grid.minGutter), px(grid.maxGutter)],
				[
					'Column',
					px(rounded ? grid.minColumnRounded : grid.minColumn),
					px(grid.maxColumn),
				],
			],
			[1, 2]
		),
		`In the CSS: ${code(`--${p}grid-max-width`)}, ` +
			`${code(`--${p}grid-gutter`)} (growing from one gutter to the ` +
			`other), and ${code(`--${p}grid-columns`)}. Two classes use them: ` +
			`${code('.u-container')} (the max width, centered, with a gutter ` +
			`of padding each side) and ${code('.u-grid')} (a grid with the ` +
			`gutter as its gap).`
	)
}

// --- What the grid fields won't take ---
// A value that can't be drawn: the fields refuse it and say why, rather
// than committing a container wider than its screen or columns with no
// width left.

// Why a grid can't hold its columns, or null: the gutters (one at each edge
// and one between each pair of columns) leave less than a pixel per column.
export const gridRoomProblem = (grid: GridConfig): string | null => {
	const r = computeGrid(grid)
	if (r.minColumn < 1) {
		return `No room for ${grid.columns} columns on mobile (${px(r.minContainer)})`
	}
	if (r.maxColumn < 1) {
		return `No room for ${grid.columns} columns on desktop (${px(r.maxContainer)})`
	}
	return null
}

// Why the container can't take this max width, or null.
export const containerProblem = (grid: GridConfig, containerMax: number): string | null =>
	containerMax > grid.maxViewport
		? `Wider than the desktop screen (${px(grid.maxViewport)})`
		: gridRoomProblem({ ...grid, containerMax })

// Why a screen width can't be this, or null: mobile has to be narrower
// than desktop, and both have to leave the grid room for its columns.
export const screenWidthProblem = (
	grid: GridConfig,
	key: 'minViewport' | 'maxViewport',
	value: number
): string | null => {
	const next = { ...grid, [key]: value }
	if (next.minViewport >= next.maxViewport) {
		return key === 'minViewport'
			? `Mobile has to be narrower than desktop (${px(grid.maxViewport)})`
			: `Desktop has to be wider than mobile (${px(grid.minViewport)})`
	}
	return gridRoomProblem(next)
}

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
		oneUpPairs: true,
		customPairs: [],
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
