import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	FORMAT_VERSION,
	STORAGE_KEY,
	decodeSystem,
	defaultSharedSystem,
	encodeSystem,
	readSavedSystem,
	type SharedSystem,
} from '../../src/utils/systemLink.ts'

// A system with every field away from its default.
const edited = (): SharedSystem => {
	const screens = { minViewport: 360, maxViewport: 1280 }
	const d = defaultSharedSystem()
	return {
		palette: [
			{ name: 'brand', color: '#1E4D8C' },
			{ name: 'alert', color: '#A51D1D' },
		],
		type: {
			...screens,
			minFontSize: 16,
			maxFontSize: 19,
			minRatio: 1.125,
			maxRatio: 1.333,
			stepsUp: 6,
			stepsDown: 3,
		},
		space: {
			...screens,
			minBase: 18,
			maxBase: 24,
			sizes: [
				{ name: 'tight', multiplier: 0.5 },
				{ name: 'base', multiplier: 1 },
				{ name: 'loose', multiplier: 2.5 },
			],
			oneUpPairs: false,
			customPairs: [{ from: 'tight', to: 'loose' }],
		},
		grid: {
			...screens,
			containerMax: 1100,
			minGutter: 12,
			maxGutter: 40,
			columns: 8,
			roundMinColumn: 'down',
		},
		foundations: {
			...d.foundations,
			radiusBase: 6,
			radii: [
				{ name: 'sm', multiplier: 0.5 },
				{ name: 'card', multiplier: 2 },
			],
			borderBase: 2,
			borders: [
				{ name: 'hairline', multiplier: 0.5 },
				{ name: 'thick', multiplier: 3 },
			],
			shadowIntensity: 1.4,
			shadowColor: '#1E4D8C',
			shadowColorDark: '#0A0A0A',
			elevationBackground: { scale: 1, shade: 100 },
			elevationBackgroundDark: null,
			elevationForeground: { scale: 0, shade: 50 },
			elevationForegroundDark: { scale: 0, shade: 800 },
			elevationOn: false,
		},
		prefix: 'brand',
	}
}

// localStorage stand-in for readSavedSystem, which reads window.localStorage.
const withStorage = (store: Record<string, string>, run: () => void) => {
	const g = globalThis as unknown as { window?: unknown }
	g.window = { localStorage: { getItem: (k: string) => store[k] ?? null } }
	try {
		run()
	} finally {
		delete g.window
	}
}

test('an untouched system is the empty string', () => {
	assert.equal(encodeSystem(defaultSharedSystem()), '')
})

test('an edit writes the version and only the fields that changed', () => {
	const s = defaultSharedSystem()
	assert.equal(
		encodeSystem({ ...s, type: { ...s.type, maxRatio: 1.333 } }),
		`v=${FORMAT_VERSION}&ratio=1.2,1.333`
	)
})

test('every field survives a round trip, under a name of its own', () => {
	const encoded = encodeSystem(edited())
	assert.deepEqual(decodeSystem(encoded), edited())
	const keys = encoded.split('&').map((f) => f.split('=')[0])
	assert.equal(new Set(keys).size, keys.length, `a key repeats in ${encoded}`)
})

test('the link carries the prefix, cleaned up', () => {
	const s = defaultSharedSystem()
	assert.equal(encodeSystem({ ...s, prefix: 'brand' }), 'v=3&prefix=brand')
	assert.equal(decodeSystem('v=3&prefix=Brand%20Co')?.prefix, 'brand-co')
})

test('the screen widths set every fluid scale at once', () => {
	const decoded = decodeSystem('v=3&screens=360,1280')
	assert.ok(decoded)
	for (const config of [decoded.type, decoded.space, decoded.grid]) {
		assert.equal(config.minViewport, 360)
		assert.equal(config.maxViewport, 1280)
	}
})

test('a malformed field keeps its default and the rest still load', () => {
	const decoded = decodeSystem(
		'v=3&ratio=abc&steps=4,1&body=-1,20&column-round=sideways&gutter=8'
	)
	assert.ok(decoded)
	const d = defaultSharedSystem()
	assert.equal(decoded.type.minRatio, d.type.minRatio)
	assert.equal(decoded.type.minFontSize, d.type.minFontSize)
	assert.equal(decoded.grid.roundMinColumn, d.grid.roundMinColumn)
	assert.equal(decoded.grid.minGutter, d.grid.minGutter)
	assert.equal(decoded.type.stepsUp, 4)
	assert.equal(decoded.type.stepsDown, 1)
})

test('a field out of range is cleaned up by its engine', () => {
	const decoded = decodeSystem(
		'v=3&columns=0&shadow-intensity=9&ratio=0.5,1.25'
	)
	assert.ok(decoded)
	assert.equal(decoded.grid.columns, 1)
	assert.equal(decoded.foundations.shadowIntensity, 2)
	assert.equal(decoded.type.minRatio, 1)
})

test('the ladders travel as name:multiplier lists', () => {
	const s = defaultSharedSystem()
	const encoded = encodeSystem({
		...s,
		space: {
			...s.space,
			sizes: [
				{ name: 's', multiplier: 1 },
				{ name: 'm', multiplier: 1.5 },
			],
		},
	})
	assert.equal(encoded, 'v=3&space-sizes=s:1,m:1.5')
	assert.deepEqual(decodeSystem(encoded)?.space.sizes, [
		{ name: 's', multiplier: 1 },
		{ name: 'm', multiplier: 1.5 },
	])
})

test('the pairs travel as a toggle and a from:to list', () => {
	const s = defaultSharedSystem()
	const encoded = encodeSystem({
		...s,
		space: {
			...s.space,
			oneUpPairs: false,
			customPairs: [
				{ from: 's', to: 'l' },
				{ from: 'm', to: '2xl' },
			],
		},
	})
	assert.equal(encoded, 'v=3&one-up-pairs=off&pairs=s:l,m:2xl')
	assert.deepEqual(decodeSystem(encoded)?.space.customPairs, [
		{ from: 's', to: 'l' },
		{ from: 'm', to: '2xl' },
	])
	// Checked against the link's own sizes, wherever the fields sit in it.
	const reordered = decodeSystem('v=3&pairs=tight:loose&space-sizes=tight:1,loose:2')
	assert.deepEqual(reordered?.space.customPairs, [{ from: 'tight', to: 'loose' }])
	// A pair naming a size the link doesn't have is dropped, whole.
	assert.equal(decodeSystem('v=3&pairs=s:l,s:huge'), null)
	assert.equal(decodeSystem('v=3&one-up-pairs=maybe'), null)
})

test('the details that are on travel as a list', () => {
	const s = defaultSharedSystem()
	const off = (f: Partial<typeof s.foundations>) =>
		encodeSystem({ ...s, foundations: { ...s.foundations, ...f } })
	assert.equal(off({ elevationOn: false }), 'v=3&details=radii,borders')
	assert.equal(
		off({ radiiOn: false, bordersOn: false, elevationOn: false }),
		'v=3&details=none'
	)
	const decoded = decodeSystem('v=3&details=borders')
	assert.equal(decoded?.foundations.radiiOn, false)
	assert.equal(decoded?.foundations.bordersOn, true)
	assert.equal(decoded?.foundations.elevationOn, false)
	// A link from before the switches has every part on; a part it doesn't
	// know keeps the default.
	assert.equal(decodeSystem('v=2&radius=6')?.foundations.elevationOn, true)
	assert.equal(decodeSystem('v=3&details=radii,motion'), null)
})

test('the elevation preview names palette shades, checked against the palette', () => {
	const s = defaultSharedSystem()
	// Light then dark; unpicked, each is `auto`: the palette's most
	// neutral scale.
	assert.equal(
		encodeSystem({
			...s,
			foundations: { ...s.foundations, elevationForegroundDark: { scale: 0, shade: 700 } },
		}),
		'v=3&elevation-foreground=auto,0-700'
	)
	const two = 'colors=blue:5799DB,red:E11D48'
	const decoded = decodeSystem(`v=3&${two}&elevation-background=1-50,auto`)?.foundations
	assert.deepEqual(decoded?.elevationBackground, { scale: 1, shade: 50 })
	assert.equal(decoded?.elevationBackgroundDark, null)
	// A scale the link's palette doesn't have, or a shade no scale has.
	for (const bad of ['1-50,auto', '0-55,0-900', '0-50', 'x-50,0-900', 'auto']) {
		assert.equal(
			decodeSystem(`v=3&prefix=p&elevation-background=${bad}`)?.foundations
				.elevationBackground,
			null,
			bad
		)
	}
})

test('a ladder with a bad stop keeps its default, whole', () => {
	const d = defaultSharedSystem()
	for (const raw of [
		's:1,s:2', // a name twice
		's:1,m:', // no multiplier
		's:-1', // negative
		'none:0,sm:1', // none is always there already
	]) {
		const decoded = decodeSystem(`v=3&radii=${raw}&radius=6`)
		assert.ok(decoded, raw)
		assert.deepEqual(decoded.foundations.radii, d.foundations.radii, raw)
	}
})

test('an early format-2 border count still reads, and a ladder wins over it', () => {
	const counted = decodeSystem('v=2&border-sizes=5')
	assert.ok(counted)
	assert.deepEqual(
		counted.foundations.borders.map((b) => b.name),
		['s', 'm', 'l', 'xl', '2xl']
	)
	// And it is never written back: the ladder is.
	const written = encodeSystem(counted)
	assert.ok(written.includes('&borders=s:1,m:2,l:4,xl:6,2xl:8'), written)
	assert.ok(!written.includes('border-sizes'), written)
	const both = decodeSystem('v=2&borders=s:1,m:3&border-sizes=5')
	assert.deepEqual(
		both?.foundations.borders.map((b) => b.name),
		['s', 'm']
	)
})

test('percent-encoded commas and colons still read', () => {
	const decoded = decodeSystem('v=3&body=17%2C21&colors=brand%3A1E4D8C')
	assert.ok(decoded)
	assert.equal(decoded.type.minFontSize, 17)
	assert.deepEqual(decoded.palette, [{ name: 'brand', color: '#1E4D8C' }])
})

test('nothing valid, only defaults, or an unknown version decode to null', () => {
	for (const encoded of [
		'',
		'garbage',
		'v=2',
		'v=2&ratio=x',
		// Each version's own defaults: format 2 was written before Material 3.
		'v=2&body=18,20&space=16,20',
		'v=3',
		'v=3&body=16,20&space=8,32&gutter=8,32',
	]) {
		assert.equal(decodeSystem(encoded), null, encoded)
	}
	// Its fields can't be trusted to mean what they mean in format 3.
	assert.equal(decodeSystem('v=4&ratio=1.5,1.5'), null)
})

test('a format-2 link opens with the defaults it was written against', () => {
	// Format 2 left out whatever matched the defaults before Material 3, so
	// that's what its missing values mean: the link opens as it always did.
	const decoded = decodeSystem('v=2&prefix=brand')
	assert.ok(decoded)
	assert.equal(decoded.type.minFontSize, 18)
	assert.equal(decoded.type.stepsUp, 5)
	assert.equal(decoded.space.minBase, 16)
	assert.equal(decoded.space.maxBase, 20)
	assert.equal(decoded.grid.minGutter, 16)
	assert.equal(decoded.foundations.radiusBase, 8)
	assert.deepEqual(
		decoded.foundations.radii.map((r) => r.name),
		['sm', 'md', 'lg', 'xl']
	)
	// It comes back out as format 3 with those values spelled out, so it
	// keeps opening the same.
	const written = encodeSystem(decoded)
	assert.match(written, /^v=3&/)
	assert.deepEqual(decodeSystem(written), decoded)
})

test('a link from before format 2 still opens', () => {
	const decoded = decodeSystem(
		'p=blue:1E4D8C&t=320,1440,18,22,1.2,1.25,5,2&s=320,1440,16,20,1240,16,32,60,16,0&f=12|1|3|1|000000|000000'
	)
	assert.ok(decoded)
	assert.deepEqual(decoded.palette, [{ name: 'blue', color: '#1E4D8C' }])
	assert.equal(decoded.type.maxFontSize, 22)
	assert.equal(decoded.grid.columns, 16)
	assert.equal(decoded.foundations.radiusBase, 12)
	assert.equal(decoded.prefix, '')
})

test('in an old link, the type segment sets the screen widths, then space', () => {
	const both = decodeSystem(
		't=320,1200,18,20,1.2,1.25,5,2&s=360,1300,16,20,1240,16,32,60,12,0'
	)
	assert.ok(both)
	for (const config of [both.type, both.space, both.grid]) {
		assert.equal(config.maxViewport, 1200)
	}
	const spaceOnly = decodeSystem('s=360,1300,16,20,1240,16,32,60,12,0')
	assert.ok(spaceOnly)
	for (const config of [spaceOnly.type, spaceOnly.space, spaceOnly.grid]) {
		assert.equal(config.minViewport, 360)
		assert.equal(config.maxViewport, 1300)
	}
})

test('an old link comes back out as format 3, its defaults spelled out', () => {
	const decoded = decodeSystem('t=320,1200,18,20,1.2,1.25,5,2')
	assert.ok(decoded)
	assert.equal(
		encodeSystem(decoded),
		'v=3&screens=320,1200&body=18,20&steps=5,2&space=16,20&gutter=16,32&radius=8&radii=sm:0.5,md:1,lg:2,xl:4'
	)
})

test('the autosave is read from its one key', () => {
	withStorage({ [STORAGE_KEY]: encodeSystem(edited()) }, () => {
		assert.deepEqual(readSavedSystem(), edited())
	})
	// Saved back to the defaults: nothing to offer, and the old per-section
	// keys are not consulted once the new key exists.
	withStorage(
		{ [STORAGE_KEY]: '', 'designer-utils:type-scale': '320,1440,18,22,1.2,1.25,5,2' },
		() => assert.equal(readSavedSystem(), null)
	)
	withStorage({}, () => assert.equal(readSavedSystem(), null))
})

test('an autosave from before format 2 still restores', () => {
	withStorage(
		{
			'color-scale-generator:palette': 'brand:1E4D8C',
			'designer-utils:foundations': '12|1|3|1|000000|000000',
		},
		() => {
			const saved = readSavedSystem()
			assert.ok(saved)
			assert.deepEqual(saved.palette, [{ name: 'brand', color: '#1E4D8C' }])
			assert.equal(saved.foundations.radiusBase, 12)
		}
	)
})

test('an untouched old autosave is not mistaken for an edit', () => {
	// Saves from when motion and fonts were picked are longer strings, but
	// hold nothing but the defaults.
	withStorage(
		{
			'designer-utils:foundations': '8|1|3|1|150|250|400|000000|000000',
			'designer-utils:type-scale':
				'320,1440,18,20,1.2,1.25,5,2|system-ui|system-ui|ui-monospace|',
		},
		() => assert.equal(readSavedSystem(), null)
	)
})
