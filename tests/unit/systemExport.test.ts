import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	FIGMA_COLLECTIONS,
	FIGMA_UNSUPPORTED,
	defaultPalette,
	systemCss,
	systemMarkdown,
	systemTokenFiles,
	type SystemState,
} from '../../src/utils/systemExport.ts'
import { DEFAULT_TYPE_CONFIG } from '../../src/utils/typeScale.ts'
import { DEFAULT_GRID, DEFAULT_SPACE } from '../../src/utils/spaceScale.ts'
import { DEFAULT_FOUNDATIONS } from '../../src/utils/foundations.ts'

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

test('the style guide covers every layer, in page order', () => {
	const md = systemMarkdown(state())
	const headings = md.split('\n').filter((l) => l.startsWith('## '))
	assert.deepEqual(headings, [
		'## Color',
		'## Type',
		'## Space',
		'## Layout grid',
		'## Corner radii',
		'## Border widths',
		'## Elevation',
		'## Using it',
	])
	// One row per type step, and the pairs only when there are some.
	const steps = DEFAULT_TYPE_CONFIG.stepsUp + DEFAULT_TYPE_CONFIG.stepsDown + 1
	assert.equal(md.match(/^\| -?\d+ \| `--step-/gm)?.length, steps)
	assert.ok(md.includes('### Pairs'))
	const noPairs = systemMarkdown({
		...state(),
		space: { ...DEFAULT_SPACE, oneUpPairs: false },
	})
	assert.ok(!noPairs.includes('### Pairs'))
})

test('every variable the style guide names is one the CSS defines', () => {
	const edited: SystemState = {
		...state(),
		palette: [
			{ name: 'brand', color: '#1E4D8C' },
			{ name: 'alert', color: '#A51D1D' },
		],
		space: {
			...DEFAULT_SPACE,
			sizes: [
				{ name: 'tight', multiplier: 0.5 },
				{ name: 'base', multiplier: 1 },
				{ name: 'loose', multiplier: 2.5 },
			],
			customPairs: [{ from: 'tight', to: 'loose' }],
		},
		foundations: {
			...DEFAULT_FOUNDATIONS,
			radii: [{ name: 'card', multiplier: 2 }],
			borders: [{ name: 'hairline', multiplier: 0.5 }],
		},
	}
	const withoutDetails: SystemState = {
		...edited,
		foundations: { ...edited.foundations, radiiOn: false, elevationOn: false },
	}
	for (const [system, prefix] of [
		[edited, ''],
		[edited, 'ds'],
		[withoutDetails, ''],
	] as const) {
		const md = systemMarkdown(system, prefix)
		const css = systemCss(system, 'hex', prefix)
		const named = new Set(
			(md.match(/--[a-z0-9-]+/g) ?? []).filter((m) => /[a-z]/.test(m))
		)
		assert.ok(named.size > 30, `only ${named.size} variables named`)
		// A detail that's off isn't in the guide, the example included.
		if (!system.foundations.radiiOn) assert.ok(!md.includes('radius-'), 'radii are off')
		if (!system.foundations.elevationOn) {
			assert.ok(!md.includes('elevation-'), 'elevation is off')
		}
		for (const name of named) {
			assert.ok(css.includes(`${name}:`), `${name} isn't in the CSS (prefix '${prefix}')`)
			if (prefix) assert.ok(name.startsWith(`--${prefix}-`), name)
		}
		// The example uses the system's own names, not the defaults'.
		assert.ok(md.includes(`padding: var(--${prefix ? 'ds-' : ''}space-loose);`))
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
