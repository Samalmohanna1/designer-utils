import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	FIGMA_COLLECTIONS,
	FIGMA_UNSUPPORTED,
	STORAGE_KEYS,
	decodeSystemHash,
	defaultPalette,
	encodeSystemHash,
	readSavedSystem,
	systemCss,
	systemTokenFiles,
	type SystemState,
} from '../../src/utils/systemExport.ts'
import { colorUtils } from '../../src/utils/colorUtils.ts'
import {
	DEFAULT_TYPE_CONFIG,
	encodeConfig,
} from '../../src/utils/typeScale.ts'
import {
	DEFAULT_GRID,
	DEFAULT_SPACE,
	encodeSpaceGrid,
} from '../../src/utils/spaceScale.ts'
import {
	DEFAULT_FOUNDATIONS,
	encodeFoundations,
} from '../../src/utils/foundations.ts'

const state = (): SystemState => ({
	palette: defaultPalette(),
	type: DEFAULT_TYPE_CONFIG,
	space: DEFAULT_SPACE,
	grid: DEFAULT_GRID,
	foundations: DEFAULT_FOUNDATIONS,
})

// Every token in a tree, flattened to [path, token].
const tokens = (
	node: Record<string, unknown>,
	path: string[] = []
): [string, Record<string, unknown>][] => {
	const out: [string, Record<string, unknown>][] = []
	for (const [key, value] of Object.entries(node)) {
		if (!value || typeof value !== 'object') continue
		const record = value as Record<string, unknown>
		if ('$type' in record) out.push([[...path, key].join('.'), record])
		else out.push(...tokens(record, [...path, key]))
	}
	return out
}

test('the export is one file per Figma variable mode, named for the page', () => {
	const files = systemTokenFiles(state())
	assert.deepEqual(
		files.map((f) => [f.collection, f.mode]),
		[
			['Color', 'Light'],
			['Color', 'Dark'],
			['Responsive', 'Mobile'],
			['Responsive', 'Desktop'],
			['Base', 'Default'],
		]
	)
	// `<Collection>-<Mode>.json`, in a folder per collection inside the zip.
	assert.deepEqual(
		files.map((f) => f.path),
		[
			'Color/Color-Light.json',
			'Color/Color-Dark.json',
			'Responsive/Responsive-Mobile.json',
			'Responsive/Responsive-Desktop.json',
			'Base/Base-Default.json',
		]
	)
	for (const f of files) assert.ok(f.path.endsWith(`/${f.filename}`))
})

test('every collection card has its files', () => {
	const files = systemTokenFiles(state())
	for (const collection of FIGMA_COLLECTIONS) {
		assert.deepEqual(
			files.filter((f) => f.collection === collection.name).map((f) => f.mode),
			collection.modes.map((m) => m.name)
		)
	}
})

test('each file is valid JSON with no mode wrapper left inside', () => {
	for (const file of systemTokenFiles(state())) {
		const parsed = JSON.parse(file.json)
		for (const mode of ['light', 'dark', 'min', 'max']) {
			assert.ok(
				!(mode in parsed),
				`${file.filename} should not nest a ${mode} group`
			)
		}
	}
})

test('dimensions are px, as the importer requires', () => {
	for (const file of systemTokenFiles(state())) {
		for (const [path, token] of tokens(JSON.parse(file.json))) {
			if (token.$type === 'dimension') {
				assert.equal(
					(token.$value as { unit: string }).unit,
					'px',
					`${path} must be px`
				)
			}
		}
	}
})

test('rem values are converted, not just relabelled', () => {
	const files = systemTokenFiles(state())
	const max = JSON.parse(files.find((f) => f.mode === 'Desktop')!.json)
	// Step 0 is 20px at the max viewport: 1.25rem -> 20px, not 1.25px.
	const step0 = tokens(max).find(([p]) => p.endsWith('font-size.step-0'))
	assert.ok(step0)
	assert.deepEqual(step0[1].$value, { value: 20, unit: 'px' })
})

test('motion is gone from every export, and Base holds radii and borders only', () => {
	const statics = JSON.parse(
		systemTokenFiles(state()).find((f) => f.collection === 'Base')!.json
	)
	assert.deepEqual(Object.keys(statics), ['radius', 'border'])
	const css = systemCss(state())
	assert.ok(!/--duration-|--ease-/.test(css), 'no duration or easing variables')
})

test('an autosave from when motion was picked is not mistaken for an edit', () => {
	// The old 9-part foundations save carried three durations. Untouched, it
	// must not raise the restore banner just because its string is longer.
	const store: Record<string, string> = {
		[STORAGE_KEYS.foundations]: '8|1|3|1|150|250|400|000000|000000',
	}
	const g = globalThis as unknown as { window?: unknown }
	g.window = { localStorage: { getItem: (k: string) => store[k] ?? null } }
	try {
		assert.equal(readSavedSystem(), null)
		store[STORAGE_KEYS.foundations] = '12|1|3|1|150|250|400|000000|000000'
		assert.equal(readSavedSystem()?.foundations?.radiusBase, 12)
	} finally {
		delete g.window
	}
})

test('no export carries font tokens now that fonts are not picked here', () => {
	// Emitting default stacks nobody chose would put a `font/heading =
	// system-ui` variable in Figma and --font-* lines in the CSS.
	for (const file of systemTokenFiles(state())) {
		for (const [path, token] of tokens(JSON.parse(file.json))) {
			assert.ok(
				!['fontFamily', 'fontWeight'].includes(token.$type as string),
				`${file.filename} carries ${path}`
			)
		}
	}
	const css = systemCss(state())
	assert.ok(!/--font-/.test(css), 'no --font-* variables')
	assert.ok(!css.includes('@import'), 'no font @imports')
})

test('an autosave from when fonts were picked is not mistaken for an edit', () => {
	// The old type save carried |stacks after the numbers. Untouched, it must
	// not raise the restore banner just because its string is longer.
	const store: Record<string, string> = {
		[STORAGE_KEYS.type]: `${encodeConfig(DEFAULT_TYPE_CONFIG)}|system-ui|system-ui|ui-monospace|`,
	}
	const g = globalThis as unknown as { window?: unknown }
	g.window = { localStorage: { getItem: (k: string) => store[k] ?? null } }
	try {
		assert.equal(readSavedSystem(), null)
		store[STORAGE_KEYS.type] = `${encodeConfig({ ...DEFAULT_TYPE_CONFIG, maxFontSize: 22 })}|system-ui|system-ui|ui-monospace|`
		assert.equal(readSavedSystem()?.type?.maxFontSize, 22)
	} finally {
		delete g.window
	}
})

test('token types Figma has no variable for are dropped entirely', () => {
	const unsupported: string[] = FIGMA_UNSUPPORTED.map((u) => u.type)
	assert.deepEqual(unsupported, ['shadow'])
	for (const file of systemTokenFiles(state())) {
		for (const [path, token] of tokens(JSON.parse(file.json))) {
			assert.ok(
				!unsupported.includes(token.$type as string),
				`${file.filename} still carries ${path} (${token.$type})`
			)
		}
	}
})

test('groups emptied by the pruning do not ship as empty objects', () => {
	for (const file of systemTokenFiles(state())) {
		const walk = (node: Record<string, unknown>, path: string[] = []) => {
			for (const [key, value] of Object.entries(node)) {
				if (!value || typeof value !== 'object') continue
				const record = value as Record<string, unknown>
				if ('$type' in record) continue
				assert.ok(
					Object.keys(record).length > 0,
					`${file.filename}: ${[...path, key].join('.')} is empty`
				)
				walk(record, [...path, key])
			}
		}
		walk(JSON.parse(file.json))
	}
})

test('a prefix nests inside every mode file rather than clobbering it', () => {
	for (const file of systemTokenFiles(state(), 'brand')) {
		const parsed = JSON.parse(file.json)
		assert.deepEqual(
			Object.keys(parsed),
			['brand'],
			`${file.filename} should nest under the prefix`
		)
	}
})

test('the system hash omits segments that match the defaults', () => {
	const defaults = {
		p: colorUtils.encodePalette(defaultPalette()),
		t: encodeConfig(DEFAULT_TYPE_CONFIG),
		s: encodeSpaceGrid(DEFAULT_SPACE, DEFAULT_GRID),
		f: encodeFoundations(DEFAULT_FOUNDATIONS),
	}
	// An untouched system keeps the URL clean.
	assert.equal(encodeSystemHash(defaults), '')
	// Edit one section and only that segment appears.
	const edited = encodeSystemHash({ ...defaults, p: 'blue:1E4D8C' })
	assert.equal(edited, 'p=blue:1E4D8C')
})

test('a full system hash round-trips through decode', () => {
	const encoded = encodeSystemHash({
		p: colorUtils.encodePalette([{ name: 'blue', color: '#1E4D8C' }]),
		t: encodeConfig({ ...DEFAULT_TYPE_CONFIG, maxFontSize: 22 }),
		s: encodeSpaceGrid(DEFAULT_SPACE, { ...DEFAULT_GRID, columns: 16 }),
		f: encodeFoundations({ ...DEFAULT_FOUNDATIONS, radiusBase: 12 }),
	})
	const parts = decodeSystemHash(encoded)
	assert.ok(parts)
	assert.deepEqual(parts.palette, [{ name: 'blue', color: '#1E4D8C' }])
	assert.equal(parts.type?.maxFontSize, 22)
	assert.equal(parts.spaceGrid?.grid.columns, 16)
	assert.equal(parts.foundations?.radiusBase, 12)
})

test('a legacy single-segment hash parses as one segment', () => {
	const parts = decodeSystemHash('t=320,1200,18,20,1.2,1.25,5,2')
	assert.ok(parts)
	assert.ok(parts.type)
	assert.equal(parts.type.maxViewport, 1200)
})

test('a hash with nothing valid decodes to null', () => {
	assert.equal(decodeSystemHash(''), null)
	assert.equal(decodeSystemHash('garbage'), null)
})
