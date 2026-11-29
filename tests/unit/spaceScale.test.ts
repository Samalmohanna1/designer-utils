import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	DEFAULT_GRID,
	DEFAULT_SPACE,
	SPACE_PRESETS,
	computeGrid,
	containerProblem,
	decodePairs,
	decodeSpaceGrid,
	encodePairs,
	generateSpacePairs,
	generateSpaceSizes,
	gridRoomProblem,
	gutterClampFor,
	pairsAfterLadderChange,
	screenWidthProblem,
	toCss,
} from '../../src/utils/spaceScale.ts'

test('the default unit is 8px on mobile and 32px on desktop', () => {
	const sizes = generateSpaceSizes(DEFAULT_SPACE)
	assert.deepEqual(
		sizes.map((s) => s.minSize),
		[2, 4, 6, 8, 12, 16, 24, 32, 48]
	)
	// Desktop sits on Material 3's 4px grid.
	assert.deepEqual(
		sizes.map((s) => s.maxSize),
		[8, 16, 24, 32, 48, 64, 96, 128, 192]
	)
	for (const pair of generateSpacePairs(DEFAULT_SPACE)) {
		assert.equal(pair.maxSize % 4, 0, pair.label)
	}
	assert.deepEqual(
		sizes.map((s) => s.label),
		['3xs', '2xs', 'xs', 's', 'm', 'l', 'xl', '2xl', '3xl']
	)
	// Each size reports its multiplier (the "× s" column), and `s` is the unit.
	assert.deepEqual(
		sizes.map((s) => s.multiplier),
		[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6]
	)
})

test('the sizes are the ladder, in its order and under its names', () => {
	const sizes = generateSpaceSizes({
		...DEFAULT_SPACE,
		sizes: [
			{ name: 'tight', multiplier: 0.5 },
			{ name: 'loose', multiplier: 2 },
		],
	})
	assert.deepEqual(
		sizes.map((s) => [s.label, s.minSize, s.maxSize]),
		[
			['tight', 4, 16],
			['loose', 16, 64],
		]
	)
	const pairs = generateSpacePairs({
		...DEFAULT_SPACE,
		sizes: [
			{ name: 'tight', multiplier: 0.5 },
			{ name: 'loose', multiplier: 2 },
		],
	})
	assert.deepEqual(
		pairs.map((p) => p.label),
		['tight-loose']
	)
})

test('one-up pairs are a toggle, and custom pairs come after them', () => {
	assert.deepEqual(generateSpacePairs({ ...DEFAULT_SPACE, oneUpPairs: false }), [])
	const [sl] = generateSpacePairs({
		...DEFAULT_SPACE,
		oneUpPairs: false,
		customPairs: [{ from: 's', to: 'l' }],
	})
	// From s on mobile (8px) to l on desktop (32 × 2).
	assert.deepEqual(
		[sl.label, sl.minSize, sl.maxSize, sl.custom],
		['s-l', 8, 64, true]
	)
	const both = generateSpacePairs({
		...DEFAULT_SPACE,
		customPairs: [
			{ from: 's', to: 'l' },
			{ from: 's', to: 'm' },
		],
	})
	// s-m is a one-up pair already, so it's listed once, as one.
	assert.deepEqual(
		both.filter((p) => p.label === 's-m').map((p) => p.custom),
		[false]
	)
	assert.equal(both.at(-1)?.label, 's-l')
})

test('a pair whose name a size already has is left out', () => {
	const pairs = generateSpacePairs({
		...DEFAULT_SPACE,
		sizes: [
			{ name: 's', multiplier: 1 },
			{ name: 'm', multiplier: 2 },
			{ name: 's-m', multiplier: 3 },
		],
	})
	// Both would be --space-s-m; the size keeps the name.
	assert.deepEqual(
		pairs.map((p) => p.label),
		['m-s-m']
	)
})

test('custom pairs follow a renamed size and go with a removed one', () => {
	const before = SPACE_PRESETS[0].stops
	const pair = [{ from: 's', to: 'l' }]
	const renamed = before.map((s) => (s.name === 's' ? { ...s, name: 'base' } : s))
	assert.deepEqual(pairsAfterLadderChange(before, renamed, pair), [
		{ from: 'base', to: 'l' },
	])
	// A preset swap renames every size, position by position.
	assert.deepEqual(pairsAfterLadderChange(before, SPACE_PRESETS[1].stops, pair), [
		{ from: '4', to: '8' },
	])
	const removed = before.filter((s) => s.name !== 'l')
	assert.deepEqual(
		pairsAfterLadderChange(before, removed, [...pair, { from: 'm', to: 'xl' }]),
		[{ from: 'm', to: 'xl' }]
	)
})

test('custom pairs decode all or nothing, against the sizes', () => {
	const sizes = SPACE_PRESETS[0].stops
	const pairs = [
		{ from: 's', to: 'l' },
		{ from: 'xs', to: '2xl' },
	]
	assert.deepEqual(decodePairs(encodePairs(pairs), sizes), pairs)
	for (const raw of ['s:s', 's:l,s:l', 's:huge', 's', 's:l:xl']) {
		assert.equal(decodePairs(raw, sizes), null, raw)
	}
})

test('the CSS heads the one-up and custom pairs separately', () => {
	const css = (config: typeof DEFAULT_SPACE) =>
		toCss(
			generateSpaceSizes(config),
			generateSpacePairs(config),
			computeGrid(DEFAULT_GRID),
			gutterClampFor(DEFAULT_GRID)
		)
	const mixed = css({ ...DEFAULT_SPACE, customPairs: [{ from: 's', to: 'l' }] })
	assert.ok(mixed.indexOf('/* One-up pairs */') < mixed.indexOf('/* Custom pairs */'))
	assert.match(mixed, /--space-s-l: clamp\(0\.5rem, .+, 4rem\);/)
	// No pairs, no empty headings.
	assert.ok(!css({ ...DEFAULT_SPACE, oneUpPairs: false }).includes('pairs */'))
})

test('the numbered preset is the T-shirt multipliers under other names', () => {
	assert.deepEqual(
		SPACE_PRESETS[0].stops.map((s) => s.multiplier),
		SPACE_PRESETS[1].stops.map((s) => s.multiplier)
	)
})

test('sizes scale with the base', () => {
	const sizes = generateSpaceSizes({ ...DEFAULT_SPACE, minBase: 32 })
	// Every multiplier doubles when the base does.
	assert.deepEqual(
		sizes.map((s) => s.minSize),
		[8, 16, 24, 32, 48, 64, 96, 128, 192]
	)
})

test('pairs step one size up, min of N to max of N+1', () => {
	const sizes = generateSpaceSizes(DEFAULT_SPACE)
	const pairs = generateSpacePairs(DEFAULT_SPACE)
	assert.equal(pairs.length, sizes.length - 1)
	assert.equal(pairs[0].label, '3xs-2xs')
	assert.equal(pairs[0].from, '3xs')
	assert.equal(pairs[0].to, '2xs')
})

test('the grid reserves one gutter of padding each side plus the inner gaps', () => {
	// columnWidth = (container - (cols + 1) * gutter) / cols. At @min the
	// container is the min viewport; at @max it's containerMax.
	const grid = computeGrid(DEFAULT_GRID)
	const { minViewport, containerMax, minGutter, maxGutter, columns } =
		DEFAULT_GRID
	assert.equal(grid.minContainer, minViewport)
	assert.equal(grid.maxContainer, containerMax)
	assert.equal(
		grid.minColumn,
		(minViewport - (columns + 1) * minGutter) / columns
	)
	assert.equal(
		grid.maxColumn,
		(containerMax - (columns + 1) * maxGutter) / columns
	)
})

test('a container is never wider than its screen', () => {
	// A max width past the desktop screen fills that screen; one under the
	// mobile screen holds on mobile too.
	const wide = computeGrid({ ...DEFAULT_GRID, containerMax: 1456 })
	assert.equal(wide.maxContainer, 1440)
	const narrow = computeGrid({ ...DEFAULT_GRID, containerMax: 300 })
	assert.equal(narrow.minContainer, 300)
	assert.equal(narrow.maxContainer, 300)
})

test("the grid fields refuse what can't be drawn, and say why", () => {
	assert.equal(containerProblem(DEFAULT_GRID, 1240), null)
	assert.equal(containerProblem(DEFAULT_GRID, 1440), null)
	assert.equal(
		containerProblem(DEFAULT_GRID, 1456),
		'Wider than the desktop screen (1440px)'
	)
	// 13 gutters of 30px are wider than a 320px phone.
	assert.equal(
		gridRoomProblem({ ...DEFAULT_GRID, minGutter: 30 }),
		'No room for 12 columns on mobile (320px)'
	)
	assert.equal(
		gridRoomProblem({ ...DEFAULT_GRID, columns: 40, maxGutter: 31 }),
		'No room for 40 columns on mobile (320px)'
	)
	assert.equal(
		containerProblem(DEFAULT_GRID, 400),
		'No room for 12 columns on desktop (400px)'
	)
	assert.equal(gridRoomProblem(DEFAULT_GRID), null)
})

test('mobile stays narrower than desktop, with room for the grid', () => {
	assert.equal(screenWidthProblem(DEFAULT_GRID, 'minViewport', 375), null)
	assert.equal(
		screenWidthProblem(DEFAULT_GRID, 'minViewport', 1500),
		'Mobile has to be narrower than desktop (1440px)'
	)
	assert.equal(
		screenWidthProblem(DEFAULT_GRID, 'maxViewport', 320),
		'Desktop has to be wider than mobile (320px)'
	)
	assert.equal(
		screenWidthProblem(DEFAULT_GRID, 'minViewport', 100),
		'No room for 12 columns on mobile (100px)'
	)
})

test('@min column rounding is opt-in and directional', () => {
	// A 16px gutter leaves 112px for 12 columns on a 320px screen.
	const grid = { ...DEFAULT_GRID, minGutter: 16 }
	const unrounded = computeGrid(grid)
	assert.ok(!Number.isInteger(unrounded.minColumn), 'this case has a remainder')
	assert.equal(unrounded.minColumnRounded, unrounded.minColumn)
	const down = computeGrid({ ...grid, roundMinColumn: 'down' })
	const up = computeGrid({ ...grid, roundMinColumn: 'up' })
	assert.equal(down.minColumnRounded, Math.floor(unrounded.minColumn))
	assert.equal(up.minColumnRounded, Math.ceil(unrounded.minColumn))
})

test('a space segment from before format 2 still opens', () => {
	// The eighth number was a column max width the grid never used.
	const decoded = decodeSpaceGrid('320,1440,18,22,1240,16,40,60,16,1')
	assert.ok(decoded)
	assert.deepEqual(decoded.space, { ...DEFAULT_SPACE, minBase: 18, maxBase: 22 })
	assert.deepEqual(decoded.grid, {
		...DEFAULT_GRID,
		minGutter: 16,
		maxGutter: 40,
		columns: 16,
		roundMinColumn: 'up',
	})
})

test('a malformed space segment decodes to null so the caller falls back', () => {
	assert.equal(decodeSpaceGrid(''), null)
	assert.equal(decodeSpaceGrid('1,2,3'), null)
})
