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
		space: { ...screens, minBase: 18, maxBase: 24 },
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
			borderBase: 2,
			borderSteps: 5,
			shadowIntensity: 1.4,
			shadowColor: '#1E4D8C',
			shadowColorDark: '#0A0A0A',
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
	assert.equal(encodeSystem({ ...s, prefix: 'brand' }), 'v=2&prefix=brand')
	assert.equal(decodeSystem('v=2&prefix=Brand%20Co')?.prefix, 'brand-co')
})

test('the screen widths set every fluid scale at once', () => {
	const decoded = decodeSystem('v=2&screens=360,1280')
	assert.ok(decoded)
	for (const config of [decoded.type, decoded.space, decoded.grid]) {
		assert.equal(config.minViewport, 360)
		assert.equal(config.maxViewport, 1280)
	}
})

test('a malformed field keeps its default and the rest still load', () => {
	const decoded = decodeSystem(
		'v=2&ratio=abc&steps=4,1&body=-1,20&column-round=sideways&gutter=8'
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
		'v=2&columns=0&shadow-intensity=9&border-sizes=99&ratio=0.5,1.25'
	)
	assert.ok(decoded)
	assert.equal(decoded.grid.columns, 1)
	assert.equal(decoded.foundations.shadowIntensity, 2)
	assert.equal(decoded.foundations.borderSteps, 7)
	assert.equal(decoded.type.minRatio, 1)
})

test('percent-encoded commas and colons still read', () => {
	const decoded = decodeSystem('v=2&body=17%2C21&colors=brand%3A1E4D8C')
	assert.ok(decoded)
	assert.equal(decoded.type.minFontSize, 17)
	assert.deepEqual(decoded.palette, [{ name: 'brand', color: '#1E4D8C' }])
})

test('nothing valid, only defaults, or an unknown version decode to null', () => {
	for (const encoded of ['', 'garbage', 'v=2', 'v=2&ratio=x', 'v=2&body=18,20']) {
		assert.equal(decodeSystem(encoded), null, encoded)
	}
	// Its fields can't be trusted to mean what they mean in format 2.
	assert.equal(decodeSystem('v=3&ratio=1.5,1.5'), null)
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

test('an old link comes back out as format 2', () => {
	const decoded = decodeSystem('t=320,1200,18,20,1.2,1.25,5,2')
	assert.ok(decoded)
	assert.equal(encodeSystem(decoded), 'v=2&screens=320,1200')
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
