// The unified "whole system" export: every tool section's live state merged
// into one CSS block, a Markdown style guide, or the DTCG token files. (The
// share link and autosave that carry the same state are utils/systemLink.)
//
// Token mode strategy (documented in CLAUDE.md): top-level `light`/`dark`
// groups hold the theme-dependent layers (color, elevation), top-level
// `min`/`max` hold the viewport-dependent layers (font-size, space, grid),
// and the static layers (radius, border) sit at the top level.

import { colorUtils, type ColorValueFormat } from './colorUtils.ts'
import {
	generateTypeScale,
	toCss as typeCss,
	typeTokensObject,
	type TypeScaleConfig,
} from './typeScale.ts'
import {
	generateSpaceSizes,
	generateSpacePairs,
	computeGrid,
	gutterClampFor,
	toCss as spaceCss,
	spaceTokensObject,
	type SpaceConfig,
	type GridConfig,
} from './spaceScale.ts'
import {
	toCss as foundationsCss,
	foundationsTokensObject,
	type FoundationsConfig,
} from './foundations.ts'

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
// it rather than emitted verbatim (the CSS export keeps rem). One value rule
// — dimensions in px — plus one token type it has no variable for at all:
// shadows are dropped here and carried into Figma as pasteable layers
// instead (foundations.foundationsToSvg).
export const FIGMA_UNSUPPORTED = [
	{ type: 'shadow', label: 'Elevation shadows' },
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
// border, or the prefix group wrapping them) has no modes and is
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
		holds: 'Radii and border widths',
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
