// The unified "whole system" export and serialization: every tool section's
// live state merged into one CSS block, one Tailwind @theme, or one DTCG token
// file — plus the combined URL-hash codec and the localStorage autosave reader
// the single-page island uses.
//
// Token mode strategy (documented in CLAUDE.md): top-level `light`/`dark`
// groups hold the theme-dependent layers (color, elevation), top-level
// `min`/`max` hold the viewport-dependent layers (font-size, space, grid),
// and the static layers (radius, border, motion) sit at the top level.

import { colorUtils, type ColorValueFormat } from './colorUtils.ts'
import {
	DEFAULT_TYPE_CONFIG,
	decodeConfig,
	encodeConfig,
	generateTypeScale,
	toCss as typeCss,
	toTailwind as typeTailwind,
	typeTokensObject,
	type TypeScaleConfig,
} from './typeScale.ts'
import {
	DEFAULT_SPACE,
	DEFAULT_GRID,
	decodeSpaceGrid,
	encodeSpaceGrid,
	generateSpaceSizes,
	generateSpacePairs,
	computeGrid,
	gutterClampFor,
	toCss as spaceCss,
	toTailwind as spaceTailwind,
	spaceTokensObject,
	type SpaceConfig,
	type GridConfig,
} from './spaceScale.ts'
import {
	DEFAULT_FOUNDATIONS,
	decodeFoundations,
	encodeFoundations,
	toCss as foundationsCss,
	toTailwind as foundationsTailwind,
	foundationsTokensObject,
	type FoundationsConfig,
} from './foundations.ts'

export const STORAGE_KEYS = {
	// The color key predates the suite naming; kept for existing autosaves.
	palette: 'color-scale-generator:palette',
	type: 'designer-utils:type-scale',
	space: 'designer-utils:space-grid',
	foundations: 'designer-utils:foundations',
} as const

export interface SystemState {
	palette: { name: string; color: string }[]
	type: TypeScaleConfig
	space: SpaceConfig
	grid: GridConfig
	foundations: FoundationsConfig
}

export const defaultPalette = (): { name: string; color: string }[] => {
	const color = colorUtils.defaultColorForIndex(0)
	return [{ name: colorUtils.nameFromHex(color), color }]
}

// --- Combined URL-hash codec ---
// The single page serializes every section into one hash of &-joined
// segments: `#p=<palette>&t=<type>&s=<space+grid>&f=<foundations>`. Segment
// keys match the old per-page prefixes, so a legacy single-tool link
// (`#t=…`) parses as a one-segment hash. Segments whose encoding equals the
// default are omitted to keep share links short. Segment values never
// contain a raw '&': palette names are slugified and the rest are numbers
// and hexes.

const SEGMENT_ORDER = ['p', 't', 's', 'f'] as const
type SegmentKey = (typeof SEGMENT_ORDER)[number]

const defaultEncoded = (): Record<SegmentKey, string> => ({
	p: colorUtils.encodePalette(defaultPalette()),
	t: encodeConfig(DEFAULT_TYPE_CONFIG),
	s: encodeSpaceGrid(DEFAULT_SPACE, DEFAULT_GRID),
	f: encodeFoundations(DEFAULT_FOUNDATIONS),
})

export const encodeSystemHash = (
	encoded: Record<SegmentKey, string>
): string => {
	const defaults = defaultEncoded()
	return SEGMENT_ORDER.filter((k) => encoded[k] !== defaults[k])
		.map((k) => `${k}=${encoded[k]}`)
		.join('&')
}

// The decoded segments a hash carries (each optional — a segment is present
// only when it decodes to something valid).
export interface SystemHashParts {
	palette?: { name: string; color: string }[]
	type?: TypeScaleConfig
	spaceGrid?: { space: SpaceConfig; grid: GridConfig }
	foundations?: FoundationsConfig
}

export const decodeSystemHash = (encoded: string): SystemHashParts | null => {
	const parts: SystemHashParts = {}
	for (const segment of encoded.split('&')) {
		const eq = segment.indexOf('=')
		if (eq < 1) continue
		const key = segment.slice(0, eq)
		const value = segment.slice(eq + 1)
		if (!value) continue
		if (key === 'p') {
			const entries = colorUtils.decodePalette(value)
			if (entries.length > 0) parts.palette = entries
		} else if (key === 't') {
			const config = decodeConfig(value)
			if (config) parts.type = config
		} else if (key === 's') {
			const spaceGrid = decodeSpaceGrid(value)
			if (spaceGrid) parts.spaceGrid = spaceGrid
		} else if (key === 'f') {
			const config = decodeFoundations(value)
			if (config) parts.foundations = config
		}
	}
	return Object.keys(parts).length > 0 ? parts : null
}

// The previous session's autosave (each tool's localStorage key), decoded.
// Segments equal to the default are dropped — only real user state counts,
// so the restore banner never offers to "restore" the defaults. Client-only.
export const readSavedSystem = (): SystemHashParts | null => {
	const read = (key: string): string | null => {
		try {
			return window.localStorage.getItem(key)
		} catch {
			return null
		}
	}
	const defaults = defaultEncoded()
	const parts: SystemHashParts = {}

	const palette = read(STORAGE_KEYS.palette)
	if (palette && palette !== defaults.p) {
		const entries = colorUtils.decodePalette(palette)
		if (entries.length > 0) parts.palette = entries
	}
	// Compared after a decode/encode round trip: saves from when the tool
	// picked fonts carry trailing stack parts, so an untouched scale would
	// otherwise look edited and raise the restore banner.
	const type = read(STORAGE_KEYS.type)
	const typeConfig = type ? decodeConfig(type) : null
	if (typeConfig && encodeConfig(typeConfig) !== defaults.t) {
		parts.type = typeConfig
	}
	const space = read(STORAGE_KEYS.space)
	if (space && space !== defaults.s) {
		const spaceGrid = decodeSpaceGrid(space)
		if (spaceGrid) parts.spaceGrid = spaceGrid
	}
	const foundations = read(STORAGE_KEYS.foundations)
	if (foundations && foundations !== defaults.f) {
		const config = decodeFoundations(foundations)
		if (config) parts.foundations = config
	}
	return Object.keys(parts).length > 0 ? parts : null
}

// --- Merged export builders ---

const spaceParts = (state: SystemState) => {
	const sizes = generateSpaceSizes(state.space)
	const pairs = generateSpacePairs(state.space)
	const grid = computeGrid(state.grid)
	const gutter = gutterClampFor(state.grid)
	return { sizes, pairs, grid, gutter }
}

export const systemCss = (
	state: SystemState,
	colorFormat: ColorValueFormat = 'hex',
	prefix = ''
): string => {
	const data = colorUtils.paletteShadeData(state.palette)
	const { sizes, pairs, grid, gutter } = spaceParts(state)
	return [
		'/* ===== Color ===== */',
		colorUtils.paletteCss(data, colorFormat, prefix),
		'',
		'/* ===== Type ===== */',
		typeCss(generateTypeScale(state.type), prefix),
		'',
		'/* ===== Space & Grid ===== */',
		spaceCss(sizes, pairs, grid, gutter, prefix),
		'',
		'/* ===== Foundations ===== */',
		foundationsCss(state.foundations, prefix),
	].join('\n')
}

export const systemTailwind = (
	state: SystemState,
	colorFormat: ColorValueFormat = 'hex',
	prefix = ''
): string => {
	const data = colorUtils.paletteShadeData(state.palette)
	const { sizes, pairs, grid, gutter } = spaceParts(state)
	// Tailwind 4 merges repeated @theme blocks, so the sections stay readable.
	// The color and elevation overrides are `.dark` blocks, but Tailwind 4's
	// `dark:` variant follows prefers-color-scheme unless told otherwise — so
	// the export declares the class variant, keeping both on one switch.
	return [
		'/* Dark mode: add the `dark` class to <html> to switch themes. */',
		'@custom-variant dark (&:where(.dark, .dark *));',
		'',
		'/* ===== Color ===== */',
		colorUtils.paletteTailwind(data, colorFormat, prefix),
		'',
		'/* ===== Type ===== */',
		typeTailwind(generateTypeScale(state.type), prefix),
		'',
		'/* ===== Space & Grid ===== */',
		spaceTailwind(sizes, pairs, grid, gutter, prefix),
		'',
		'/* ===== Foundations ===== */',
		foundationsTailwind(state.foundations, prefix),
	].join('\n')
}

// The Markdown style guide documents the color palette (the other layers
// have no Markdown representation).
export const systemMarkdown = (state: SystemState): string =>
	colorUtils.paletteMarkdown(colorUtils.paletteShadeData(state.palette))

// Merge two token trees one group level deep, so e.g. color's `light` group
// and elevation's `light` group land in the same top-level mode group (and,
// with a prefix, the nested prefix groups merge instead of clobbering).
const mergeGroups = (
	...trees: Record<string, unknown>[]
): Record<string, unknown> => {
	const out: Record<string, unknown> = {}
	for (const tree of trees) {
		for (const [key, value] of Object.entries(tree)) {
			const existing = out[key]
			out[key] =
				existing &&
				typeof existing === 'object' &&
				value &&
				typeof value === 'object'
					? mergeGroups(
							existing as Record<string, unknown>,
							value as Record<string, unknown>
					  )
					: value
		}
	}
	return out
}

const systemTokenTree = (
	state: SystemState,
	prefix: string
): Record<string, unknown> => {
	const data = colorUtils.paletteShadeData(state.palette)
	const { sizes, pairs, grid } = spaceParts(state)
	return mergeGroups(
		colorUtils.paletteTokensObject(data, prefix),
		typeTokensObject(generateTypeScale(state.type), prefix),
		spaceTokensObject(sizes, pairs, grid, prefix),
		foundationsTokensObject(state.foundations, prefix)
	)
}

// --- Figma variable import ---
// Figma's importer takes only part of DTCG, so the token files are shaped for
// it rather than emitted verbatim (the CSS/Tailwind exports keep the rem/ms
// values). Two value rules — dimensions in px, durations in seconds — plus
// two token types it has no variable for at all. Those are dropped here and carried into Figma as
// pasteable layers instead (foundations.foundationsToSvg).
export const FIGMA_UNSUPPORTED = [
	{ type: 'shadow', label: 'Elevation shadows' },
	{ type: 'cubicBezier', label: 'Easing curves' },
] as const

const UNSUPPORTED_TYPES: readonly string[] = FIGMA_UNSUPPORTED.map(
	(u) => u.type
)

const roundTo = (n: number, places = 3): number =>
	Math.round(n * 10 ** places) / 10 ** places

const isToken = (n: unknown): n is Record<string, unknown> =>
	!!n && typeof n === 'object' && '$type' in (n as Record<string, unknown>)

// Reshapes one token for Figma, or returns null when Figma has no variable
// type for it. Values the importer already accepts pass through untouched.
const figmaToken = (
	token: Record<string, unknown>
): Record<string, unknown> | null => {
	const type = token.$type
	if (typeof type === 'string' && UNSUPPORTED_TYPES.includes(type)) return null
	const value = token.$value
	if (
		type === 'dimension' &&
		value &&
		typeof value === 'object' &&
		(value as { unit?: string }).unit === 'rem'
	) {
		const { value: v } = value as { value: number }
		return { ...token, $value: { value: roundTo(v * 16), unit: 'px' } }
	}
	if (
		type === 'duration' &&
		value &&
		typeof value === 'object' &&
		(value as { unit?: string }).unit === 'ms'
	) {
		const { value: v } = value as { value: number }
		return { ...token, $value: { value: roundTo(v / 1000), unit: 's' } }
	}
	return token
}

// Walks a token tree applying figmaToken, pruning dropped tokens and any
// group left empty by the pruning.
const figmaReady = (node: Record<string, unknown>): Record<string, unknown> => {
	const out: Record<string, unknown> = {}
	for (const [key, value] of Object.entries(node)) {
		if (!value || typeof value !== 'object') continue
		if (isToken(value)) {
			const token = figmaToken(value)
			if (token) out[key] = token
			continue
		}
		const group = figmaReady(value as Record<string, unknown>)
		if (Object.keys(group).length > 0) out[key] = group
	}
	return out
}

// Figma imports one JSON file per mode (drop them into a new collection, or
// "Import mode" on an existing mode), so a single merged file can only ever
// land as nested groups inside one mode. The engines emit `light`/`dark` and
// `min`/`max` groups at the top level; each becomes a mode of the collection
// below, under the name the page uses. Whatever else is up there (radius,
// border, duration, or the prefix group wrapping them) has no modes and is
// the Base collection's one mode (`group: null`).
export const FIGMA_COLLECTIONS = [
	{
		name: 'Color',
		holds: 'Every shade of every scale',
		modes: [
			{ group: 'light', name: 'Light' },
			{ group: 'dark', name: 'Dark' },
		],
	},
	{
		name: 'Responsive',
		holds: 'Type sizes, space, and the grid',
		modes: [
			{ group: 'min', name: 'Mobile' },
			{ group: 'max', name: 'Desktop' },
		],
	},
	{
		name: 'Base',
		holds: 'Radii, border widths, and durations',
		modes: [{ group: null, name: 'Default' }],
	},
] as const

const MODE_GROUPS: readonly string[] = FIGMA_COLLECTIONS.flatMap((c) =>
	c.modes.flatMap((m) => (m.group ? [m.group] : []))
)

export interface TokenFile {
	collection: string
	// The Figma mode this file becomes: Light, Mobile, Default…
	mode: string
	// `<Collection>-<Mode>.json`, the naming Figma's import prompt shows.
	filename: string
	// Where it sits in the .zip: one folder per collection.
	path: string
	json: string
}

export const systemTokenFiles = (
	state: SystemState,
	prefix = ''
): TokenFile[] => {
	const tree = figmaReady(systemTokenTree(state, prefix))
	const unmoded = Object.fromEntries(
		Object.entries(tree).filter(([key]) => !MODE_GROUPS.includes(key))
	)
	return FIGMA_COLLECTIONS.flatMap((collection) =>
		collection.modes.flatMap((mode) => {
			const group = mode.group ? tree[mode.group] : unmoded
			if (!group || Object.keys(group).length === 0) return []
			const filename = `${collection.name}-${mode.name}.json`
			return [
				{
					collection: collection.name,
					mode: mode.name,
					filename,
					path: `${collection.name}/${filename}`,
					json: JSON.stringify(group, null, 2),
				},
			]
		})
	)
}
