// The foundations engine: corner radii, border widths, and elevation
// shadows — the token layers a design system needs beyond color/type/space.
// Pure functions, no DOM; the one place foundations logic lives (mirrors
// colorUtils / typeScale / spaceScale). Motion (durations and easings) was
// dropped 2026-11-28 as not earning its place yet; old links that carry
// durations still decode.

import { colorUtils } from './colorUtils.ts'
import { withPrefix } from './typeScale.ts'

export interface FoundationsConfig {
	radiusBase: number // px — the `md` radius; the ladder scales off it
	borderBase: number // px — the `s` width; the T-shirt ladder scales off it
	borderSteps: number // how many T-shirt sizes to emit (1..BORDER_LADDER)
	shadowColor: string // hex — tint for every elevation shadow in light mode
	shadowColorDark: string // hex — the dark-mode tint, picked independently
	shadowIntensity: number // 0.5–2 multiplier on shadow opacity
}

export const DEFAULT_FOUNDATIONS: FoundationsConfig = {
	radiusBase: 8,
	borderBase: 1,
	borderSteps: 3,
	shadowColor: '#000000',
	shadowColorDark: '#000000',
	shadowIntensity: 1,
}

// --- Corner radii ---
// Multipliers on the base (md). `full` is the pill/circle special case.
export const RADIUS_SIZES: { label: string; multiplier: number | 'full' }[] = [
	{ label: 'none', multiplier: 0 },
	{ label: 'sm', multiplier: 0.5 },
	{ label: 'md', multiplier: 1 },
	{ label: 'lg', multiplier: 2 },
	{ label: 'xl', multiplier: 4 },
	{ label: 'full', multiplier: 'full' },
]

export interface RadiusToken {
	label: string
	px: number // 9999 for `full`
}

export const generateRadii = (config: FoundationsConfig): RadiusToken[] =>
	RADIUS_SIZES.map(({ label, multiplier }) => ({
		label,
		px:
			multiplier === 'full'
				? 9999
				: Math.round(config.radiusBase * multiplier * 100) / 100,
	}))

// --- Border widths ---
// T-shirt ladder off the base (`s`). borderSteps controls how many sizes are
// emitted, so a system can grow past the default s/m/l.
export const BORDER_LADDER: { label: string; multiplier: number }[] = [
	{ label: 's', multiplier: 1 },
	{ label: 'm', multiplier: 2 },
	{ label: 'l', multiplier: 4 },
	{ label: 'xl', multiplier: 6 },
	{ label: '2xl', multiplier: 8 },
	{ label: '3xl', multiplier: 12 },
	{ label: '4xl', multiplier: 16 },
]

export interface BorderToken {
	label: string
	px: number
}

export const generateBorders = (config: FoundationsConfig): BorderToken[] =>
	BORDER_LADDER.slice(
		0,
		Math.min(BORDER_LADDER.length, Math.max(1, Math.round(config.borderSteps)))
	).map(({ label, multiplier }) => ({
		label,
		px: Math.round(config.borderBase * multiplier * 100) / 100,
	}))

// --- Elevation ---
// Five levels, each two stacked shadows: a `key` shadow (directional, grows
// with height) and an `ambient` shadow (soft, close). Geometry is fixed;
// opacity scales with the intensity control. The dark variant keeps the
// geometry, takes its own tint, and raises opacity — shadows need more
// contrast on dark surfaces.
const ELEVATION_GEOMETRY: {
	key: { y: number; blur: number }
	ambient: { y: number; blur: number }
}[] = [
	{ key: { y: 1, blur: 2 }, ambient: { y: 1, blur: 3 } },
	{ key: { y: 2, blur: 6 }, ambient: { y: 1, blur: 4 } },
	{ key: { y: 4, blur: 12 }, ambient: { y: 2, blur: 6 } },
	{ key: { y: 8, blur: 24 }, ambient: { y: 3, blur: 8 } },
	{ key: { y: 16, blur: 48 }, ambient: { y: 4, blur: 12 } },
]

const KEY_ALPHA = 0.14
const AMBIENT_ALPHA = 0.08
const DARK_ALPHA_FACTOR = 1.8

export interface ShadowLayer {
	x: number
	y: number
	blur: number
	spread: number
	color: string // hex
	alpha: number
}

export interface ElevationToken {
	label: string // elevation-1 … elevation-5
	layers: ShadowLayer[]
}

const roundAlpha = (a: number): number => Math.min(0.6, Math.round(a * 100) / 100)

export const generateElevation = (
	config: FoundationsConfig,
	mode: 'light' | 'dark' = 'light'
): ElevationToken[] => {
	const factor =
		config.shadowIntensity * (mode === 'dark' ? DARK_ALPHA_FACTOR : 1)
	const color =
		mode === 'dark' ? config.shadowColorDark : config.shadowColor
	return ELEVATION_GEOMETRY.map((geo, i) => ({
		label: `elevation-${i + 1}`,
		layers: [
			{
				x: 0,
				y: geo.key.y,
				blur: geo.key.blur,
				spread: 0,
				color,
				alpha: roundAlpha(KEY_ALPHA * factor),
			},
			{
				x: 0,
				y: geo.ambient.y,
				blur: geo.ambient.blur,
				spread: 1,
				color,
				alpha: roundAlpha(AMBIENT_ALPHA * factor),
			},
		],
	}))
}

// A layer as CSS: `0 1px 2px 0 rgba(0, 0, 0, 0.14)`.
const layerCss = (l: ShadowLayer): string => {
	const [r, g, b] = colorUtils.hexToRgb(l.color)
	return `${l.x}px ${l.y}px ${l.blur}px ${l.spread}px rgba(${r}, ${g}, ${b}, ${l.alpha})`
}

export const elevationCss = (token: ElevationToken): string =>
	token.layers.map(layerCss).join(', ')

// --- Exports (CSS / Design Tokens) ---

export const toCss = (config: FoundationsConfig, prefix = ''): string => {
	const p = withPrefix(prefix)
	const lines = [
		'  /* Corner radii */',
		...generateRadii(config).map(
			(r) => `  --${p}radius-${r.label}: ${r.px}px;`
		),
		'',
		'  /* Border widths */',
		...generateBorders(config).map(
			(b) => `  --${p}border-${b.label}: ${b.px}px;`
		),
		'',
		'  /* Elevation */',
		...generateElevation(config, 'light').map(
			(e) => `  --${p}${e.label}: ${elevationCss(e)};`
		),
	]
	const dark = generateElevation(config, 'dark')
		.map((e) => `    --${p}${e.label}: ${elevationCss(e)};`)
		.join('\n')
	return [
		`:root {\n${lines.join('\n')}\n}`,
		'',
		'@media (prefers-color-scheme: dark) {',
		'  :root {',
		dark,
		'  }',
		'}',
	].join('\n')
}

// DTCG 2025.10 token objects. Radii/borders are px dimensions; elevation is
// the `shadow` composite type (color object + dimension objects per layer)
// under top-level light/dark mode groups (Figma modes, matching the color
// tool).
const pxDimension = (px: number) => ({
	$type: 'dimension' as const,
	$value: { value: px, unit: 'px' as const },
})

const shadowToken = (token: ElevationToken) => ({
	$type: 'shadow' as const,
	$value: token.layers.map((l) => ({
		color: colorUtils.hexToDtcgColor(l.color, l.alpha),
		offsetX: { value: l.x, unit: 'px' as const },
		offsetY: { value: l.y, unit: 'px' as const },
		blur: { value: l.blur, unit: 'px' as const },
		spread: { value: l.spread, unit: 'px' as const },
	})),
})

export const foundationsTokensObject = (
	config: FoundationsConfig,
	prefix = ''
): Record<string, unknown> => {
	const radius: Record<string, unknown> = {}
	for (const r of generateRadii(config)) radius[r.label] = pxDimension(r.px)

	const border: Record<string, unknown> = {}
	for (const b of generateBorders(config)) border[b.label] = pxDimension(b.px)

	const elevation = (mode: 'light' | 'dark') => {
		const group: Record<string, unknown> = {}
		for (const e of generateElevation(config, mode)) {
			// Keyed 1–5 under an `elevation` group.
			group[e.label.replace('elevation-', '')] = shadowToken(e)
		}
		return group
	}

	const staticGroups: Record<string, unknown> = { radius, border }
	const wrap = (g: Record<string, unknown>) =>
		prefix ? { [prefix]: g } : g
	return {
		light: wrap({ elevation: elevation('light') }),
		dark: wrap({ elevation: elevation('dark') }),
		...(prefix ? { [prefix]: staticGroups } : staticGroups),
	}
}

export const toTokens = (config: FoundationsConfig, prefix = ''): string =>
	JSON.stringify(foundationsTokensObject(config, prefix), null, 2)

// --- Figma paste (SVG) ---
// Figma has no variable type for shadows, so they can't ride along in the
// token files. This draws them as real layers instead: each elevation card
// carries its shadows as stacked <feDropShadow> primitives, which Figma
// imports as drop-shadow effects — select a card, "Create style from
// selection", and the effect style is named to match the token.

const CARD = 96
const CARD_GAP = 28
const SVG_PAD = 28
const ROW_LABEL_H = 34

const dropShadowFilter = (token: ElevationToken, id: string): string =>
	`<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%" ` +
	`color-interpolation-filters="sRGB">` +
	token.layers
		.map((l) => {
			const [r, g, b] = colorUtils.hexToRgb(l.color)
			return (
				`<feDropShadow dx="${l.x}" dy="${l.y}" ` +
				`stdDeviation="${l.blur / 2}" ` +
				`flood-color="rgb(${r}, ${g}, ${b})" flood-opacity="${l.alpha}"/>`
			)
		})
		.join('') +
	`</filter>`

// One mode's five elevation cards on the surface that mode actually uses, so
// the shadow reads the way it will in the product.
const elevationRowSvg = (
	config: FoundationsConfig,
	mode: 'light' | 'dark',
	y: number,
	radius: number
): { defs: string; body: string; width: number; height: number } => {
	const tokens = generateElevation(config, mode)
	const surface = mode === 'dark' ? '#1A1614' : '#FBFAF7'
	const cardFill = mode === 'dark' ? '#241F1B' : '#FFFFFF'
	const ink = mode === 'dark' ? '#E8E0D4' : '#1A1A1A'
	const esc = colorUtils.escapeXml
	const width =
		SVG_PAD * 2 + tokens.length * CARD + (tokens.length - 1) * CARD_GAP
	const height = ROW_LABEL_H + CARD + SVG_PAD * 2
	const defs = tokens
		.map((t, i) => dropShadowFilter(t, `elevation-${mode}-${i + 1}`))
		.join('')
	const cards = tokens
		.map((t, i) => {
			const x = SVG_PAD + i * (CARD + CARD_GAP)
			const cy = y + ROW_LABEL_H + SVG_PAD / 2
			const label = `${t.label}-${mode}`
			return (
				`<g id="${esc(label)}">` +
				`<title>${esc(label)}: ${esc(elevationCss(t))}</title>` +
				`<rect x="${x}" y="${cy}" width="${CARD}" height="${CARD}" rx="${radius}" ` +
				`fill="${cardFill}" filter="url(#elevation-${mode}-${i + 1})"/>` +
				`<text x="${x + CARD / 2}" y="${cy + CARD / 2 + 5}" text-anchor="middle" ` +
				`font-family="sans-serif" font-size="14" font-weight="700" fill="${ink}">` +
				`${i + 1}</text>` +
				`</g>`
			)
		})
		.join('')
	const heading =
		`<text x="${SVG_PAD}" y="${y + 22}" font-family="sans-serif" ` +
		`font-size="15" font-weight="700" fill="${ink}">` +
		`Elevation — ${mode}</text>`
	const bg = `<rect x="0" y="${y}" width="${width}" height="${height}" fill="${surface}"/>`
	return {
		defs,
		body: `<g id="elevation-${mode}">${bg}${heading}${cards}</g>`,
		width,
		height,
	}
}

// Both modes' elevation cards as one pasteable SVG.
export const foundationsToSvg = (config: FoundationsConfig): string => {
	const radius = Math.min(
		CARD / 2,
		generateRadii(config).find((r) => r.label === 'md')?.px ?? 8
	)
	const light = elevationRowSvg(config, 'light', 0, radius)
	const dark = elevationRowSvg(config, 'dark', light.height, radius)
	return colorUtils.wrapSvg(
		`<defs>${light.defs}${dark.defs}</defs>` + light.body + dark.body,
		Math.max(light.width, dark.width),
		light.height + dark.height
	)
}

// What a link can't be trusted with: the border ladder has only so many
// sizes, and the intensity control runs 0.5–2.
export const saneFoundations = (config: FoundationsConfig): FoundationsConfig => ({
	...config,
	borderSteps: Math.min(
		BORDER_LADDER.length,
		Math.max(1, Math.round(config.borderSteps))
	),
	shadowIntensity: Math.min(2, Math.max(0.5, config.shadowIntensity)),
})

// --- Links from before format 2 ---
// Share links and autosaves are written by utils/systemLink now. Before
// that, foundations were pipe-separated: four numbers (radius base, border
// base, border steps, shadow intensity), the light shadow hex, then the
// dark one (no '#'). Every one of those formats still decodes, ignoring
// what the system no longer has:
//   6 parts — the last one written;
//   9 parts — the three motion durations sat between the numbers and hexes;
//   8 parts — the same, before a separate dark tint (dark falls back to the
//             light hex, so those links render as they always did);
//   10 parts — no borderSteps, then three font stacks after the hex.
// Malformed input decodes to null so the caller falls back.

const HEX = /^[0-9a-fA-F]{6}$/

// Each format's numbers (validated, though only the first four are kept),
// light hex, and dark hex.
const splitFormats = (
	parts: string[]
): { numeric: string[]; hex: string; darkHex: string } | null => {
	switch (parts.length) {
		case 6:
			return { numeric: parts.slice(0, 4), hex: parts[4], darkHex: parts[5] }
		case 9:
			return { numeric: parts.slice(0, 7), hex: parts[7], darkHex: parts[8] }
		case 8:
			return { numeric: parts.slice(0, 7), hex: parts[7], darkHex: parts[7] }
		case 10:
			// [radius, border, intensity, fast, base, slow, hex, …stacks]
			return {
				numeric: [parts[0], parts[1], '3', ...parts.slice(2, 6)],
				hex: parts[6],
				darkHex: parts[6],
			}
		default:
			return null
	}
}

export const decodeFoundations = (
	encoded: string
): FoundationsConfig | null => {
	if (!encoded) return null
	const format = splitFormats(encoded.split('|'))
	if (!format) return null
	const nums = format.numeric.map((n) => parseFloat(n))
	if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null
	if (!HEX.test(format.hex) || !HEX.test(format.darkHex)) return null
	const [radiusBase, borderBase, borderSteps, shadowIntensity] = nums
	return saneFoundations({
		radiusBase,
		borderBase,
		borderSteps,
		shadowIntensity,
		shadowColor: `#${format.hex.toUpperCase()}`,
		shadowColorDark: `#${format.darkHex.toUpperCase()}`,
	})
}
