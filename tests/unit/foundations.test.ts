import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	BORDER_PRESETS,
	DEFAULT_FOUNDATIONS,
	DEFAULT_FOUNDATIONS_BEFORE_M3,
	bordersFromCount,
	decodeFoundations,
	foundationsMarkdown,
	foundationsToSvg,
	foundationsTokensObject,
	generateBorders,
	generateElevation,
	generateRadii,
	mostNeutralScale,
	shadeHex,
	surfaceShades,
	toCss,
} from '../../src/utils/foundations.ts'
import { colorUtils } from '../../src/utils/colorUtils.ts'

test("the default radii are Material 3's corners, with full as the pill case", () => {
	const px = (config: typeof DEFAULT_FOUNDATIONS) =>
		Object.fromEntries(generateRadii(config).map((r) => [r.label, r.px]))
	assert.deepEqual(px(DEFAULT_FOUNDATIONS), {
		none: 0,
		xs: 4,
		sm: 8,
		md: 12,
		lg: 16,
		xl: 28,
		full: 9999,
	})
	// What links from before Material 3 mean by the radii they leave out.
	assert.deepEqual(px(DEFAULT_FOUNDATIONS_BEFORE_M3), {
		none: 0,
		sm: 4,
		md: 8,
		lg: 16,
		xl: 32,
		full: 9999,
	})
})

test('a custom radius ladder sits between the fixed none and full', () => {
	const radii = generateRadii({
		...DEFAULT_FOUNDATIONS,
		radiusBase: 4,
		radii: [
			{ name: 'tight', multiplier: 1 },
			{ name: 'soft', multiplier: 3 },
		],
	})
	assert.deepEqual(
		radii.map((r) => [r.label, r.px]),
		[
			['none', 0],
			['tight', 4],
			['soft', 12],
			['full', 9999],
		]
	)
})

test('border widths are their ladder, each a multiple of the base', () => {
	const borders = generateBorders({
		...DEFAULT_FOUNDATIONS,
		borderBase: 1.5,
		borders: [
			{ name: 'hairline', multiplier: 0.5 },
			{ name: 'strong', multiplier: 2 },
		],
	})
	assert.deepEqual(
		borders.map((b) => [b.label, b.px]),
		[
			['hairline', 0.75],
			['strong', 3],
		]
	)
})

test('an old border count becomes the first sizes of the seven', () => {
	assert.deepEqual(bordersFromCount(3), BORDER_PRESETS[0].stops)
	assert.deepEqual(bordersFromCount(7), BORDER_PRESETS[1].stops)
	// Out of range clamps rather than shipping none or more than there are.
	assert.equal(bordersFromCount(0).length, 1)
	assert.equal(bordersFromCount(99).length, 7)
})

test('each elevation level is a key plus an ambient shadow', () => {
	const levels = generateElevation(DEFAULT_FOUNDATIONS, 'light')
	assert.equal(levels.length, 5)
	assert.deepEqual(
		levels.map((l) => l.label),
		['elevation-1', 'elevation-2', 'elevation-3', 'elevation-4', 'elevation-5']
	)
	for (const level of levels) assert.equal(level.layers.length, 2)
})

test('each color mode takes its own shadow tint', () => {
	const config = {
		...DEFAULT_FOUNDATIONS,
		shadowColor: '#1E4D8C',
		shadowColorDark: '#A51D1D',
	}
	const light = generateElevation(config, 'light')[0]
	const dark = generateElevation(config, 'dark')[0]
	assert.ok(light.layers.every((l) => l.color === '#1E4D8C'))
	assert.ok(dark.layers.every((l) => l.color === '#A51D1D'))
})

test('the dark variant raises opacity by 1.8x', () => {
	const light = generateElevation(DEFAULT_FOUNDATIONS, 'light')[0]
	const dark = generateElevation(DEFAULT_FOUNDATIONS, 'dark')[0]
	assert.equal(dark.layers[0].alpha, Number((light.layers[0].alpha * 1.8).toFixed(2)))
	// Geometry is identical between modes.
	assert.equal(dark.layers[0].y, light.layers[0].y)
	assert.equal(dark.layers[0].blur, light.layers[0].blur)
})

test('intensity scales both modes together', () => {
	const base = generateElevation(DEFAULT_FOUNDATIONS, 'light')[0]
	const doubled = generateElevation(
		{ ...DEFAULT_FOUNDATIONS, shadowIntensity: 2 },
		'light'
	)[0]
	assert.ok(doubled.layers[0].alpha > base.layers[0].alpha)
})

test('the 6-part segment, the last before format 2, still decodes', () => {
	// Every link from before the ladders had the same four radii.
	assert.deepEqual(decodeFoundations('12|1|3|1|1e4d8c|A51D1D'), {
		...DEFAULT_FOUNDATIONS_BEFORE_M3,
		radiusBase: 12,
		shadowColor: '#1E4D8C',
		shadowColorDark: '#A51D1D',
	})
})

test('a 9-part segment from when motion was picked still decodes', () => {
	// Durations sat between the numbers and the hexes; they're ignored now.
	const decoded = decodeFoundations('12|2|4|1.5|150|250|400|1E4D8C|A51D1D')
	assert.deepEqual(decoded, {
		...DEFAULT_FOUNDATIONS_BEFORE_M3,
		radiusBase: 12,
		borderBase: 2,
		borders: bordersFromCount(4),
		shadowIntensity: 1.5,
		shadowColor: '#1E4D8C',
		shadowColorDark: '#A51D1D',
	})
})

test('a palette shade is that scale\'s shade', () => {
	const palette = [{ color: '#5799DB' }, { color: '#E11D48' }]
	const blue = colorUtils.generateShades('#5799DB')
	assert.equal(shadeHex({ scale: 0, shade: 50 }, palette), blue[0])
	assert.equal(shadeHex({ scale: 0, shade: 900 }, palette), blue[9])
	assert.equal(
		shadeHex({ scale: 1, shade: 500 }, palette),
		colorUtils.generateShades('#E11D48')[5]
	)
	// A scale that's gone falls back to the first.
	assert.equal(shadeHex({ scale: 5, shade: 50 }, palette), blue[0])
})

test("the preview's surface starts on the palette's most neutral scale", () => {
	// A red brand first, a warm gray, a navy: the gray has the least color.
	const palette = [{ color: '#E11D48' }, { color: '#A8A29E' }, { color: '#1E2A5A' }]
	assert.equal(mostNeutralScale(palette), 1)
	// Cards a step lighter than the background, in both modes.
	assert.deepEqual(surfaceShades(DEFAULT_FOUNDATIONS, palette), {
		elevationBackground: { scale: 1, shade: 100 },
		elevationForeground: { scale: 1, shade: 50 },
		elevationBackgroundDark: { scale: 1, shade: 900 },
		elevationForegroundDark: { scale: 1, shade: 800 },
	})
	// A pick is kept, each mode on its own; a pick whose scale is gone goes
	// back to the neutral.
	assert.deepEqual(
		surfaceShades(
			{
				...DEFAULT_FOUNDATIONS,
				elevationBackground: { scale: 2, shade: 100 },
				elevationForegroundDark: { scale: 3, shade: 800 },
			},
			palette
		),
		{
			elevationBackground: { scale: 2, shade: 100 },
			elevationForeground: { scale: 1, shade: 50 },
			elevationBackgroundDark: { scale: 1, shade: 900 },
			elevationForegroundDark: { scale: 1, shade: 800 },
		}
	)
	// One scale is its own most neutral.
	assert.equal(mostNeutralScale([{ color: '#5799DB' }]), 0)
})

test('a part that is off is left out of the CSS, the tokens, and the guide', () => {
	const noElevation = { ...DEFAULT_FOUNDATIONS, elevationOn: false }
	const css = toCss(noElevation)
	assert.ok(css.includes('--radius-md'))
	assert.ok(!css.includes('--elevation-'))
	assert.ok(!css.includes('prefers-color-scheme'), 'no dark block without elevation')
	const tokens = foundationsTokensObject(noElevation)
	assert.deepEqual(Object.keys(tokens), ['radius', 'border'])
	assert.ok(!foundationsMarkdown(noElevation).includes('## Elevation'))
	// All off: nothing at all, rather than empty blocks.
	const none = { ...DEFAULT_FOUNDATIONS, radiiOn: false, bordersOn: false, elevationOn: false }
	assert.equal(toCss(none), '')
	assert.deepEqual(foundationsTokensObject(none, 'brand'), {})
	assert.equal(foundationsMarkdown(none), '')
})

test('the 8-part segment predating the dark tint reuses the light hex', () => {
	// Such a link must render exactly as it always did.
	const decoded = decodeFoundations('8|1|3|1|150|250|400|A51D1D')
	assert.ok(decoded)
	assert.equal(decoded.shadowColor, '#A51D1D')
	assert.equal(decoded.shadowColorDark, '#A51D1D')
})

test('the legacy 10-part segment with font stacks still decodes', () => {
	// Index 2 was shadowIntensity, 6 the hex, 7-9 the stacks (now the type tool's).
	const decoded = decodeFoundations('8|1|1|150|250|400|A51D1D|a|b|c')
	assert.ok(decoded)
	assert.equal(decoded.shadowColor, '#A51D1D')
	assert.equal(decoded.shadowColorDark, '#A51D1D')
	assert.deepEqual(decoded.borders, DEFAULT_FOUNDATIONS.borders, 'three border sizes')
})

test('malformed foundations segments decode to null', () => {
	assert.equal(decodeFoundations(''), null)
	assert.equal(decodeFoundations('nope'), null)
	// A bad dark hex is rejected rather than silently dropped.
	assert.equal(decodeFoundations('8|1|3|1|150|250|400|000000|ZZZZZZ'), null)
	// So is a negative number, in any format.
	assert.equal(decodeFoundations('8|1|3|1|-150|250|400|000000|000000'), null)
	assert.equal(decodeFoundations('8|-1|3|1|000000|000000'), null)
})

test('the Figma paste SVG carries both modes as named layers', () => {
	const svg = foundationsToSvg({
		...DEFAULT_FOUNDATIONS,
		shadowColorDark: '#A51D1D',
	})
	const ids = [...svg.matchAll(/<g id="([^"]+)"/g)].map((m) => m[1])
	// Layer ids match the token names so Figma's layer panel lines up.
	assert.ok(ids.includes('elevation-1-light'))
	assert.ok(ids.includes('elevation-5-dark'))
	assert.ok(!ids.some((id) => id.startsWith('ease-')), 'no easing curves')
	// Shadows ride as feDropShadow primitives, two per level per mode.
	assert.equal((svg.match(/feDropShadow/g) ?? []).length, 20)
	// The dark tint reaches the dark filters.
	assert.ok(svg.includes('flood-color="rgb(165, 29, 29)"'))
	assert.ok(svg.startsWith('<svg'))
})
