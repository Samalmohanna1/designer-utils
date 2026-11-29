// The share link and the autosave: the whole system as one string, which
// the URL hash and localStorage both hold.
//
// Format 2 and on are named fields, each omitted while it matches the
// default:
//
//   v=3&colors=blue:5799DB,red:E11D48&screens=360,1280&prefix=brand&ratio=1.2,1.333
//
// So an untouched system is the empty string, a small edit is a short link,
// and a later field (a custom ladder, say) is one more name that older links
// simply lack. `v` changes only when a field's meaning does — and a field
// that's left out means its default, so changing a default is a new
// version too. Version 3 (2026-11-28) is version 2's fields over the
// Material 3 defaults; a version 2 link still reads over the defaults it
// was written against. Anything without a `v` is the format before both —
// one positional segment per section (`p=…&t=…&s=…&f=…`), and one autosave
// key per section — which still decodes through the engines' legacy
// decoders.

import { colorUtils } from './colorUtils.ts'
import {
	DEFAULT_TYPE_BEFORE_M3,
	DEFAULT_TYPE_CONFIG,
	decodeConfig,
	sanitizeName,
	saneTypeConfig,
} from './typeScale.ts'
import {
	DEFAULT_GRID,
	DEFAULT_GRID_BEFORE_M3,
	DEFAULT_SPACE,
	DEFAULT_SPACE_BEFORE_M3,
	ROUND_MODES,
	decodePairs,
	decodeSpaceGrid,
	encodePairs,
	saneGrid,
} from './spaceScale.ts'
import {
	DEFAULT_FOUNDATIONS,
	DEFAULT_FOUNDATIONS_BEFORE_M3,
	DETAIL_PARTS,
	RADIUS_ENDS,
	bordersFromCount,
	decodeFoundations,
	partOn,
	type ShadeRef,
	type SurfaceKey,
	saneFoundations,
} from './foundations.ts'
import { decodeLadder, encodeLadder } from './ladder.ts'
import { defaultPalette, type SystemState } from './systemExport.ts'

export const FORMAT_VERSION = 3

// What a link carries: the system, plus the variable prefix (so a teammate
// who opens it exports the same names).
export interface SharedSystem extends SystemState {
	prefix: string
}

export const defaultSharedSystem = (): SharedSystem => ({
	palette: defaultPalette(),
	type: DEFAULT_TYPE_CONFIG,
	space: DEFAULT_SPACE,
	grid: DEFAULT_GRID,
	foundations: DEFAULT_FOUNDATIONS,
	prefix: '',
})

// The defaults that version 2, and the format before it, were written
// against: what a value they leave out means.
const defaultsBeforeM3 = (): SharedSystem => ({
	...defaultSharedSystem(),
	type: DEFAULT_TYPE_BEFORE_M3,
	space: DEFAULT_SPACE_BEFORE_M3,
	grid: DEFAULT_GRID_BEFORE_M3,
	foundations: DEFAULT_FOUNDATIONS_BEFORE_M3,
})

// The one localStorage key the autosave writes.
export const STORAGE_KEY = 'designer-utils:system'

// --- Format 2 fields ---

interface Field {
	key: string
	// Absent on a field that's only read, for links from before it was
	// replaced.
	write?: (s: SharedSystem) => string
	// The state with this field applied, or null when the value is malformed
	// (the field is then skipped and keeps its default).
	read: (raw: string, s: SharedSystem) => SharedSystem | null
}

// Exactly `count` comma-separated, finite, non-negative numbers, handed to
// `apply`; anything else is malformed.
const withNumbers = (
	raw: string,
	count: number,
	apply: (n: number[]) => SharedSystem
): SharedSystem | null => {
	const parts = raw.split(',')
	if (parts.length !== count) return null
	const n = parts.map((p) => (p.trim() === '' ? NaN : Number(p)))
	return n.every((x) => Number.isFinite(x) && x >= 0) ? apply(n) : null
}

const list = (...values: (number | string)[]): string => values.join(',')

const HEX = /^[0-9A-F]{6}$/
const bareHex = (hex: string): string => hex.replace('#', '').toUpperCase()

// A palette shade as `scale-shade` (`0-50`): null unless the scale is one
// the link's palette has and the shade is one every scale has.
const shadeRef = (raw: string, s: SharedSystem): ShadeRef | null => {
	const match = /^(\d+)-(\d+)$/.exec(raw.trim())
	if (!match) return null
	const scale = Number(match[1])
	const shade = Number(match[2])
	const shades: readonly number[] = colorUtils.shadeNumbers
	return scale < s.palette.length && shades.includes(shade) ? { scale, shade } : null
}
// A preview color left on its default (null) is `auto`; undefined is a
// value that can't be read.
const writeShadeRef = (ref: ShadeRef | null): string =>
	ref ? `${ref.scale}-${ref.shade}` : 'auto'
const readShadeRef = (raw: string, s: SharedSystem): ShadeRef | null | undefined =>
	raw.trim() === 'auto' ? null : (shadeRef(raw, s) ?? undefined)

// One of the elevation preview's colors, light then dark: palette shades,
// checked against the link's own palette (so after colors), or `auto`.
const shadePair = (key: string, light: SurfaceKey, dark: SurfaceKey): Field => ({
	key,
	write: (s) =>
		list(writeShadeRef(s.foundations[light]), writeShadeRef(s.foundations[dark])),
	read: (raw, s) => {
		const parts = raw.split(',')
		if (parts.length !== 2) return null
		const [lightRef, darkRef] = parts.map((p) => readShadeRef(p, s))
		return lightRef !== undefined && darkRef !== undefined
			? { ...s, foundations: { ...s.foundations, [light]: lightRef, [dark]: darkRef } }
			: null
	},
})

// In table order, which is the order they're written in.
const FIELDS: Field[] = [
	{
		key: 'colors',
		write: (s) => colorUtils.encodePalette(s.palette),
		read: (raw, s) => {
			const palette = colorUtils.decodePalette(raw)
			return palette.length > 0 ? { ...s, palette } : null
		},
	},
	{
		// The one pair of screen widths every fluid scale shares.
		key: 'screens',
		write: (s) => list(s.type.minViewport, s.type.maxViewport),
		read: (raw, s) =>
			withNumbers(raw, 2, ([minViewport, maxViewport]) => ({
				...s,
				type: { ...s.type, minViewport, maxViewport },
				space: { ...s.space, minViewport, maxViewport },
				grid: { ...s.grid, minViewport, maxViewport },
			})),
	},
	{
		key: 'prefix',
		write: (s) => s.prefix,
		read: (raw, s) => {
			const prefix = sanitizeName(raw)
			return prefix ? { ...s, prefix } : null
		},
	},
	{
		key: 'body',
		write: (s) => list(s.type.minFontSize, s.type.maxFontSize),
		read: (raw, s) =>
			withNumbers(raw, 2, ([minFontSize, maxFontSize]) => ({
				...s,
				type: { ...s.type, minFontSize, maxFontSize },
			})),
	},
	{
		key: 'ratio',
		write: (s) => list(s.type.minRatio, s.type.maxRatio),
		read: (raw, s) =>
			withNumbers(raw, 2, ([minRatio, maxRatio]) => ({
				...s,
				type: saneTypeConfig({ ...s.type, minRatio, maxRatio }),
			})),
	},
	{
		key: 'steps',
		write: (s) => list(s.type.stepsUp, s.type.stepsDown),
		read: (raw, s) =>
			withNumbers(raw, 2, ([stepsUp, stepsDown]) => ({
				...s,
				type: saneTypeConfig({ ...s.type, stepsUp, stepsDown }),
			})),
	},
	{
		// The space unit (the `s` size) on each screen.
		key: 'space',
		write: (s) => list(s.space.minBase, s.space.maxBase),
		read: (raw, s) =>
			withNumbers(raw, 2, ([minBase, maxBase]) => ({
				...s,
				space: { ...s.space, minBase, maxBase },
			})),
	},
	{
		key: 'space-sizes',
		write: (s) => encodeLadder(s.space.sizes),
		read: (raw, s) => {
			const sizes = decodeLadder(raw)
			return sizes && { ...s, space: { ...s.space, sizes } }
		},
	},
	{
		key: 'one-up-pairs',
		write: (s) => (s.space.oneUpPairs ? 'on' : 'off'),
		read: (raw, s) =>
			raw === 'on' || raw === 'off'
				? { ...s, space: { ...s.space, oneUpPairs: raw === 'on' } }
				: null,
	},
	{
		// Checked against the sizes, so it comes after space-sizes.
		key: 'pairs',
		write: (s) => encodePairs(s.space.customPairs),
		read: (raw, s) => {
			const customPairs = decodePairs(raw, s.space.sizes)
			return customPairs && { ...s, space: { ...s.space, customPairs } }
		},
	},
	{
		key: 'container',
		write: (s) => list(s.grid.containerMax),
		read: (raw, s) =>
			withNumbers(raw, 1, ([containerMax]) => ({
				...s,
				grid: { ...s.grid, containerMax },
			})),
	},
	{
		key: 'gutter',
		write: (s) => list(s.grid.minGutter, s.grid.maxGutter),
		read: (raw, s) =>
			withNumbers(raw, 2, ([minGutter, maxGutter]) => ({
				...s,
				grid: { ...s.grid, minGutter, maxGutter },
			})),
	},
	{
		key: 'columns',
		write: (s) => list(s.grid.columns),
		read: (raw, s) =>
			withNumbers(raw, 1, ([columns]) => ({
				...s,
				grid: saneGrid({ ...s.grid, columns }),
			})),
	},
	{
		key: 'column-round',
		write: (s) => s.grid.roundMinColumn,
		read: (raw, s) => {
			const mode = ROUND_MODES.find((m) => m === raw)
			return mode ? { ...s, grid: { ...s.grid, roundMinColumn: mode } } : null
		},
	},
	{
		// The detail parts that are on, or none: each is optional.
		key: 'details',
		write: (s) =>
			DETAIL_PARTS.filter((part) => partOn(s.foundations, part)).join(',') ||
			'none',
		read: (raw, s) => {
			const on = raw === 'none' ? [] : raw.split(',')
			if (!on.every((part) => DETAIL_PARTS.some((known) => known === part))) {
				return null
			}
			return {
				...s,
				foundations: {
					...s.foundations,
					radiiOn: on.includes('radii'),
					bordersOn: on.includes('borders'),
					elevationOn: on.includes('elevation'),
				},
			}
		},
	},
	{
		key: 'radius',
		write: (s) => list(s.foundations.radiusBase),
		read: (raw, s) =>
			withNumbers(raw, 1, ([radiusBase]) => ({
				...s,
				foundations: { ...s.foundations, radiusBase },
			})),
	},
	{
		// Between the fixed none and full, which can't be names here.
		key: 'radii',
		write: (s) => encodeLadder(s.foundations.radii),
		read: (raw, s) => {
			const radii = decodeLadder(raw, RADIUS_ENDS)
			return radii && { ...s, foundations: { ...s.foundations, radii } }
		},
	},
	{
		key: 'border',
		write: (s) => list(s.foundations.borderBase),
		read: (raw, s) =>
			withNumbers(raw, 1, ([borderBase]) => ({
				...s,
				foundations: { ...s.foundations, borderBase },
			})),
	},
	{
		// The first format-2 links counted border sizes instead of naming
		// them; read only, and before `borders`, which wins when both are
		// there.
		key: 'border-sizes',
		read: (raw, s) =>
			withNumbers(raw, 1, ([count]) => ({
				...s,
				foundations: { ...s.foundations, borders: bordersFromCount(count) },
			})),
	},
	{
		key: 'borders',
		write: (s) => encodeLadder(s.foundations.borders),
		read: (raw, s) => {
			const borders = decodeLadder(raw)
			return borders && { ...s, foundations: { ...s.foundations, borders } }
		},
	},
	{
		key: 'shadow-intensity',
		write: (s) => list(s.foundations.shadowIntensity),
		read: (raw, s) =>
			withNumbers(raw, 1, ([shadowIntensity]) => ({
				...s,
				foundations: saneFoundations({ ...s.foundations, shadowIntensity }),
			})),
	},
	{
		// Light, then dark.
		key: 'shadow-color',
		write: (s) =>
			list(
				bareHex(s.foundations.shadowColor),
				bareHex(s.foundations.shadowColorDark)
			),
		read: (raw, s) => {
			const hexes = raw.split(',').map((h) => h.trim().toUpperCase())
			if (hexes.length !== 2 || !hexes.every((h) => HEX.test(h))) return null
			return {
				...s,
				foundations: {
					...s.foundations,
					shadowColor: `#${hexes[0]}`,
					shadowColorDark: `#${hexes[1]}`,
				},
			}
		},
	},
	shadePair('elevation-background', 'elevationBackground', 'elevationBackgroundDark'),
	shadePair('elevation-foreground', 'elevationForeground', 'elevationForegroundDark'),
]

// Every field whose value isn't the one in `defaults`, as `key=value`.
const changedFields = (state: SharedSystem, defaults: SharedSystem): string[] =>
	FIELDS.flatMap((f) => {
		const value = f.write?.(state)
		return value === undefined || value === f.write?.(defaults)
			? []
			: [`${f.key}=${value}`]
	})

export const encodeSystem = (state: SharedSystem): string => {
	const fields = changedFields(state, defaultSharedSystem())
	return fields.length > 0
		? [`v=${FORMAT_VERSION}`, ...fields].join('&')
		: ''
}

// A link pasted through a chat app may come back with its commas and colons
// percent-encoded.
const uriDecoded = (raw: string): string => {
	try {
		return decodeURIComponent(raw)
	} catch {
		return raw
	}
}

// Each field in the link over the defaults it was written against.
const fromFields = (
	params: Map<string, string>,
	defaults: SharedSystem
): SharedSystem =>
	FIELDS.reduce((s, f) => {
		const raw = params.get(f.key)
		return (raw !== undefined && f.read(uriDecoded(raw), s)) || s
	}, defaults)

// --- Before format 2 ---
// One positional segment per section, each the engine's legacy encoding.
// Each also carried its own screen widths; the page has one pair, so the
// type segment's win, then space's. There was no prefix.
const fromLegacy = (segments: Map<string, string>): SharedSystem | null => {
	const p = segments.get('p')
	const t = segments.get('t')
	const s = segments.get('s')
	const f = segments.get('f')
	const palette = p ? colorUtils.decodePalette(p) : []
	const type = t ? decodeConfig(t) : null
	const spaceGrid = s ? decodeSpaceGrid(s) : null
	const foundations = f ? decodeFoundations(f) : null
	if (palette.length === 0 && !type && !spaceGrid && !foundations) return null
	const d = defaultsBeforeM3()
	const { minViewport, maxViewport } = type ?? spaceGrid?.space ?? d.type
	return {
		palette: palette.length > 0 ? palette : d.palette,
		type: { ...(type ?? d.type), minViewport, maxViewport },
		space: { ...(spaceGrid?.space ?? d.space), minViewport, maxViewport },
		grid: { ...(spaceGrid?.grid ?? d.grid), minViewport, maxViewport },
		foundations: foundations ?? d.foundations,
		prefix: '',
	}
}

// A link that holds only defaults holds nothing, as far as the page cares:
// there's nothing to load, and nothing to offer to restore. Only the
// defaults it was written against, that is: an untouched save from before
// Material 3 holds the old defaults, which aren't today's.
const unlessDefault = (
	state: SharedSystem | null,
	defaults: SharedSystem
): SharedSystem | null =>
	state && changedFields(state, defaults).length > 0 ? state : null

const params = (encoded: string): Map<string, string> => {
	const out = new Map<string, string>()
	for (const segment of encoded.split('&')) {
		const eq = segment.indexOf('=')
		if (eq < 1) continue
		const value = segment.slice(eq + 1)
		if (value) out.set(segment.slice(0, eq), value)
	}
	return out
}

// Null when the string holds nothing valid, or only the defaults. A version
// this page doesn't know is null too: its fields can't be trusted to mean
// what they mean here.
export const decodeSystem = (encoded: string): SharedSystem | null => {
	const fields = params(encoded)
	const version = fields.get('v')
	const before = defaultsBeforeM3()
	if (version === undefined) return unlessDefault(fromLegacy(fields), before)
	if (version === '2') return unlessDefault(fromFields(fields, before), before)
	if (version === String(FORMAT_VERSION)) {
		const now = defaultSharedSystem()
		return unlessDefault(fromFields(fields, now), now)
	}
	return null
}

// The per-section keys the autosave wrote before format 2, each holding that
// section's legacy segment. Read only to restore a save from then; they're
// never written again.
const LEGACY_STORAGE_KEYS = [
	['p', 'color-scale-generator:palette'],
	['t', 'designer-utils:type-scale'],
	['s', 'designer-utils:space-grid'],
	['f', 'designer-utils:foundations'],
] as const

// The previous session's autosave, or null when there's none or it's just
// the defaults (so the restore banner never offers to "restore" those).
// Client-only.
export const readSavedSystem = (): SharedSystem | null => {
	const read = (key: string): string | null => {
		try {
			return window.localStorage.getItem(key)
		} catch {
			return null
		}
	}
	const saved = read(STORAGE_KEY)
	if (saved !== null) return decodeSystem(saved)
	const legacy = new Map<string, string>()
	for (const [segment, key] of LEGACY_STORAGE_KEYS) {
		const value = read(key)
		if (value) legacy.set(segment, value)
	}
	return unlessDefault(fromLegacy(legacy), defaultsBeforeM3())
}
