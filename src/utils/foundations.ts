// The foundations engine: corner radii, border widths, and elevation
// shadows — the token layers a design system needs beyond color/type/space.
// Pure functions, no DOM; the one place foundations logic lives (mirrors
// colorUtils / typeScale / spaceScale). Motion (durations and easings) was
// dropped 2026-11-28 as not earning its place yet; old links that carry
// durations still decode.

import { colorUtils } from './colorUtils.ts'
import { withPrefix } from './typeScale.ts'
import type { Ladder, LadderPreset } from './ladder.ts'
import { blocks, code, table } from './markdown.ts'

// A shade of one of the palette's scales, by the scale's position (the
// order the link lists them in) and the shade's number.
export interface ShadeRef {
	scale: number
	shade: number
}

// A palette shade's hex. A scale that's gone falls back to the first.
export const shadeHex = (ref: ShadeRef, palette: readonly { color: string }[]): string => {
	const scale = palette[ref.scale] ?? palette[0]
	const at = (colorUtils.shadeNumbers as readonly number[]).indexOf(ref.shade)
	return colorUtils.generateShades(scale.color)[Math.max(0, at)]
}

// The scale with the least color in it, by its base's OKLCH chroma. A
// preview surface starts there, since a surface is usually a neutral and
// the first scale is usually the brand color: a red brand drew red panels.
export const mostNeutralScale = (palette: readonly { color: string }[]): number =>
	palette.reduce(
		(best, { color }, i) =>
			colorUtils.hexToOklch(color).c < colorUtils.hexToOklch(palette[best].color).c
				? i
				: best,
		0
	)

// The elevation preview's colors, per mode, and the shade of the most
// neutral scale each starts on: in light, cards a step lighter than what
// they sit on; in dark, a step lighter too, the way a raised surface is
// lit in a dark theme.
export const SURFACE_DEFAULTS = {
	elevationBackground: 100,
	elevationForeground: 50,
	elevationBackgroundDark: 900,
	elevationForegroundDark: 800,
} as const
export type SurfaceKey = keyof typeof SURFACE_DEFAULTS

// Each preview color as a shade: the user's pick, or until there is one
// (null, or a scale that's gone), its default on the most neutral scale.
export const surfaceShades = (
	config: Pick<FoundationsConfig, SurfaceKey>,
	palette: readonly { color: string }[]
): Record<SurfaceKey, ShadeRef> => {
	const neutral = mostNeutralScale(palette)
	const resolve = (key: SurfaceKey): ShadeRef => {
		const ref = config[key]
		return ref && ref.scale < palette.length
			? ref
			: { scale: neutral, shade: SURFACE_DEFAULTS[key] }
	}
	return {
		elevationBackground: resolve('elevationBackground'),
		elevationForeground: resolve('elevationForeground'),
		elevationBackgroundDark: resolve('elevationBackgroundDark'),
		elevationForegroundDark: resolve('elevationForegroundDark'),
	}
}

export interface FoundationsConfig {
	radiusBase: number // px — the 1× radius; every radius is a multiple of it
	radii: Ladder // the radii between none and full
	borderBase: number // px — the 1× width; every width is a multiple of it
	borders: Ladder
	shadowColor: string // hex — tint for every elevation shadow in light mode
	shadowColorDark: string // hex — the dark-mode tint, picked independently
	shadowIntensity: number // 0.5–2 multiplier on shadow opacity
	// What the elevation preview paints, per mode: the background, and the
	// foreground — the cards the shadows lift. Shades of the user's own
	// palette, so a tint is judged against the colors it will really sit
	// on. null until one is picked (see surfaceShades). Preview only; not
	// exported.
	elevationBackground: ShadeRef | null
	elevationBackgroundDark: ShadeRef | null
	elevationForeground: ShadeRef | null
	elevationForegroundDark: ShadeRef | null
	// Each part is optional (the page calls the section "Details"): one
	// that's off is left out of every export.
	radiiOn: boolean
	bordersOn: boolean
	elevationOn: boolean
}

export const DETAIL_PARTS = ['radii', 'borders', 'elevation'] as const
export type DetailPart = (typeof DETAIL_PARTS)[number]

export const partOn = (config: FoundationsConfig, part: DetailPart): boolean =>
	part === 'radii'
		? config.radiiOn
		: part === 'borders'
			? config.bordersOn
			: config.elevationOn

// --- Corner radii ---
// The ladder is everything between the two fixed ends: `none` (0) and
// `full` (9999px, the pill/circle case), which every system has and which
// aren't multiples of anything.
export const RADIUS_ENDS = ['none', 'full'] as const

// Material 3's corner scale on a 4px base: 4 8 12 16 28. The extended one
// adds Material 3 Expressive's two largest corners, 32 and 48 (its 20px
// "large increased" has no T-shirt name between lg and xl).
export const RADIUS_PRESETS: readonly LadderPreset[] = [
	{
		name: 'Material 3 (xs–xl)',
		stops: [
			{ name: 'xs', multiplier: 1 },
			{ name: 'sm', multiplier: 2 },
			{ name: 'md', multiplier: 3 },
			{ name: 'lg', multiplier: 4 },
			{ name: 'xl', multiplier: 7 },
		],
	},
	{
		name: 'Extended (xs–3xl)',
		stops: [
			{ name: 'xs', multiplier: 1 },
			{ name: 'sm', multiplier: 2 },
			{ name: 'md', multiplier: 3 },
			{ name: 'lg', multiplier: 4 },
			{ name: 'xl', multiplier: 7 },
			{ name: '2xl', multiplier: 8 },
			{ name: '3xl', multiplier: 12 },
		],
	},
]

// The smallest a radius or a border can come to: a radius under a pixel is
// square, and a border thinner than a hairline isn't drawn.
export const RADIUS_FLOOR = 1
export const BORDER_FLOOR = 0.5

// --- Border widths ---
export const BORDER_PRESETS: readonly LadderPreset[] = [
	{
		name: 'Three (s–l)',
		stops: [
			{ name: 's', multiplier: 1 },
			{ name: 'm', multiplier: 2 },
			{ name: 'l', multiplier: 4 },
		],
	},
	{
		name: 'Seven (s–4xl)',
		stops: [
			{ name: 's', multiplier: 1 },
			{ name: 'm', multiplier: 2 },
			{ name: 'l', multiplier: 4 },
			{ name: 'xl', multiplier: 6 },
			{ name: '2xl', multiplier: 8 },
			{ name: '3xl', multiplier: 12 },
			{ name: '4xl', multiplier: 16 },
		],
	},
]

// Before the ladders, links said how many of the seven border sizes to ship.
export const bordersFromCount = (count: number): Ladder => {
	const seven = BORDER_PRESETS[1].stops
	return seven.slice(0, Math.min(seven.length, Math.max(1, Math.round(count))))
}

export const DEFAULT_FOUNDATIONS: FoundationsConfig = {
	radiusBase: 4,
	radii: RADIUS_PRESETS[0].stops,
	borderBase: 1,
	borders: BORDER_PRESETS[0].stops,
	shadowColor: '#000000',
	shadowColorDark: '#000000',
	shadowIntensity: 1,
	elevationBackground: null,
	elevationBackgroundDark: null,
	elevationForeground: null,
	elevationForegroundDark: null,
	radiiOn: true,
	bordersOn: true,
	elevationOn: true,
}

// The defaults before they moved to Material 3 (2026-11-28): an 8px base
// with sm–xl at ½, 1, 2, and 4 times it. What a link from then means when
// it leaves the radii out, and the radii every link from before the
// ladders had.
export const DEFAULT_FOUNDATIONS_BEFORE_M3: FoundationsConfig = {
	...DEFAULT_FOUNDATIONS,
	radiusBase: 8,
	radii: [
		{ name: 'sm', multiplier: 0.5 },
		{ name: 'md', multiplier: 1 },
		{ name: 'lg', multiplier: 2 },
		{ name: 'xl', multiplier: 4 },
	],
}

export interface RadiusToken {
	label: string
	px: number // 9999 for `full`
}

const times = (base: number, multiplier: number): number =>
	Math.round(base * multiplier * 100) / 100

export const generateRadii = (config: FoundationsConfig): RadiusToken[] => [
	{ label: 'none', px: 0 },
	...config.radii.map(({ name, multiplier }) => ({
		label: name,
		px: times(config.radiusBase, multiplier),
	})),
	{ label: 'full', px: 9999 },
]

export interface BorderToken {
	label: string
	px: number
}

export const generateBorders = (config: FoundationsConfig): BorderToken[] =>
	config.borders.map(({ name, multiplier }) => ({
		label: name,
		px: times(config.borderBase, multiplier),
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

// The parts that are on, each its own block of lines; '' when none is.
export const toCss = (config: FoundationsConfig, prefix = ''): string => {
	const p = withPrefix(prefix)
	const parts = [
		config.radiiOn && [
			'  /* Corner radii */',
			...generateRadii(config).map(
				(r) => `  --${p}radius-${r.label}: ${r.px}px;`
			),
		],
		config.bordersOn && [
			'  /* Border widths */',
			...generateBorders(config).map(
				(b) => `  --${p}border-${b.label}: ${b.px}px;`
			),
		],
		config.elevationOn && [
			'  /* Elevation */',
			...generateElevation(config, 'light').map(
				(e) => `  --${p}${e.label}: ${elevationCss(e)};`
			),
		],
	].filter((lines) => lines !== false)
	if (parts.length === 0) return ''
	const root = `:root {\n${parts.map((lines) => lines.join('\n')).join('\n\n')}\n}`
	if (!config.elevationOn) return root
	const dark = generateElevation(config, 'dark')
		.map((e) => `    --${p}${e.label}: ${elevationCss(e)};`)
		.join('\n')
	return [
		root,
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

	const staticGroups: Record<string, unknown> = {
		...(config.radiiOn ? { radius } : {}),
		...(config.bordersOn ? { border } : {}),
	}
	const wrap = (g: Record<string, unknown>) =>
		prefix ? { [prefix]: g } : g
	return {
		...(config.elevationOn
			? {
					light: wrap({ elevation: elevation('light') }),
					dark: wrap({ elevation: elevation('dark') }),
				}
			: {}),
		...(Object.keys(staticGroups).length > 0 ? wrap(staticGroups) : {}),
	}
}

// The style guide's radii, border, and elevation sections. Elevation lists
// its variables rather than its values: a shadow's CSS doesn't say what it
// looks like, and the values are in the CSS file.
export const foundationsMarkdown = (
	config: FoundationsConfig,
	prefix = ''
): string => {
	const p = withPrefix(prefix)
	const sizes = (layer: string, tokens: { label: string; px: number }[]) =>
		table(
			['Name', 'Variable', 'Value'],
			tokens.map((t) => [t.label, code(`--${p}${layer}-${t.label}`), `${t.px}px`]),
			[2]
		)
	const levels = generateElevation(config, 'light')
	const { shadowColor: light, shadowColorDark: dark } = config
	const tint =
		light.toUpperCase() === dark.toUpperCase()
			? `tinted ${code(light)}`
			: `tinted ${code(light)} in light mode and ${code(dark)} in dark`
	return blocks(
		config.radiiOn
			? blocks(
					'## Corner radii',
					`Multiples of ${config.radiusBase}px, between ${code('none')} and ` +
						`${code('full')} (9999px, for pills and circles).`,
					sizes('radius', generateRadii(config))
				)
			: '',
		config.bordersOn
			? blocks(
					'## Border widths',
					`Multiples of ${config.borderBase}px.`,
					sizes('border', generateBorders(config))
				)
			: '',
		config.elevationOn
			? blocks(
					'## Elevation',
					`Each of the ${levels.length} levels is a close key shadow over a ` +
						`softer ambient one, ${tint}. In dark mode they’re stronger, since ` +
						`a shadow shows less on a dark surface.`,
					table(
						['Level', 'Variable'],
						levels.map((e) => [
							e.label.replace('elevation-', ''),
							code(`--${p}${e.label}`),
						]),
						[0]
					)
				)
			: ''
	)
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
	const radius = Math.min(CARD / 2, config.radiusBase)
	const light = elevationRowSvg(config, 'light', 0, radius)
	const dark = elevationRowSvg(config, 'dark', light.height, radius)
	return colorUtils.wrapSvg(
		`<defs>${light.defs}${dark.defs}</defs>` + light.body + dark.body,
		Math.max(light.width, dark.width),
		light.height + dark.height
	)
}

// What a link can't be trusted with: the intensity control runs 0.5–2.
export const saneFoundations = (config: FoundationsConfig): FoundationsConfig => ({
	...config,
	shadowIntensity: Math.min(2, Math.max(0.5, config.shadowIntensity)),
})

// --- Links from before format 2 ---
// Share links and autosaves are written by utils/systemLink now. Before
// that, foundations were pipe-separated: four numbers (radius base, border
// base, border steps, shadow intensity), the light shadow hex, then the
// dark one (no '#'). The border steps say how many of the seven border
// sizes to ship (bordersFromCount), and the radii are the default ladder.
// Every one of those formats still decodes, ignoring what the system no
// longer has:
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
		radii: DEFAULT_FOUNDATIONS_BEFORE_M3.radii,
		borderBase,
		borders: bordersFromCount(borderSteps),
		shadowIntensity,
		shadowColor: `#${format.hex.toUpperCase()}`,
		shadowColorDark: `#${format.darkHex.toUpperCase()}`,
		elevationBackground: null,
		elevationBackgroundDark: null,
		elevationForeground: null,
		elevationForegroundDark: null,
		radiiOn: true,
		bordersOn: true,
		elevationOn: true,
	})
}
