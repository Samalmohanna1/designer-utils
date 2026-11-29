import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	MAX_STOPS,
	addLarger,
	addSmaller,
	canAddSmaller,
	decodeLadder,
	encodeLadder,
	matchingPreset,
	nameProblem,
	type LadderStop,
} from '../../src/utils/ladder.ts'
import { SPACE_PRESETS } from '../../src/utils/spaceScale.ts'
import { BORDER_PRESETS, RADIUS_PRESETS } from '../../src/utils/foundations.ts'

const names = (stops: readonly LadderStop[]) => stops.map((s) => s.name)

test('a ladder survives a round trip as name:multiplier', () => {
	for (const preset of [...SPACE_PRESETS, ...RADIUS_PRESETS, ...BORDER_PRESETS]) {
		assert.deepEqual(decodeLadder(encodeLadder(preset.stops)), preset.stops)
	}
	assert.equal(encodeLadder(BORDER_PRESETS[0].stops), 's:1,m:2,l:4')
})

test('decoding is all or nothing', () => {
	assert.equal(decodeLadder(''), null)
	assert.equal(decodeLadder('s:1,s:2'), null, 'a name twice')
	assert.equal(decodeLadder('s:1,:2'), null, 'no name')
	assert.equal(decodeLadder('s:abc'), null, 'not a number')
	assert.equal(decodeLadder('s:1:2'), null, 'too many parts')
	assert.equal(decodeLadder('full:1', ['none', 'full']), null, 'reserved')
	const many = Array.from({ length: MAX_STOPS + 1 }, (_, i) => `s${i}:${i}`)
	assert.equal(decodeLadder(many.join(',')), null, 'too many stops')
	// Names are cleaned up the way the editor cleans them.
	assert.deepEqual(decodeLadder('Card Corner:2'), [
		{ name: 'card-corner', multiplier: 2 },
	])
})

test('a name problem is said in words', () => {
	const stops = BORDER_PRESETS[0].stops
	assert.equal(nameProblem('', stops, 0), 'Needs a name')
	assert.equal(nameProblem('m', stops, 0), 'm is already used')
	assert.equal(nameProblem('m', stops, 1), null, "a stop's own name is fine")
	assert.equal(nameProblem('full', stops, 0, ['none', 'full']), 'full is always included')
})

test('a T-shirt ladder grows outward at both ends', () => {
	const space = SPACE_PRESETS[0].stops
	const larger = addLarger(space)
	assert.deepEqual(larger.at(-1), { name: '4xl', multiplier: 9 }, '×1.5, like 2xl→3xl')
	const smaller = addSmaller(space)
	assert.deepEqual(smaller[0], { name: '4xs', multiplier: 0.125 })
	assert.deepEqual(names(addLarger(BORDER_PRESETS[0].stops)).at(-1), 'xl')
	assert.deepEqual(names(addSmaller(RADIUS_PRESETS[0].stops))[0], '2xs')
	assert.deepEqual(names(addLarger(RADIUS_PRESETS[0].stops)).at(-1), '2xl')
	// Whole multiples stay whole: Material 3's 28 (7× on a 4px base) steps
	// on to 48, not the ×1.75 step's 49.
	assert.equal(addLarger(RADIUS_PRESETS[0].stops).at(-1)?.multiplier, 12)
	assert.equal(
		addLarger(addSmaller(RADIUS_PRESETS[0].stops)).at(-1)?.multiplier,
		12,
		'a half stop at the small end changes nothing at the large one'
	)
	assert.equal(addLarger(BORDER_PRESETS[0].stops).at(-1)?.multiplier, 8)
})

test('a numbered ladder keeps counting', () => {
	const numbered = SPACE_PRESETS[1].stops
	assert.deepEqual(addLarger(numbered).at(-1), { name: '36', multiplier: 9 })
	// 0.5 has no variable-safe spelling but 0-5.
	assert.deepEqual(addSmaller(numbered)[0], { name: '0-5', multiplier: 0.125 })
})

test('any other naming gets a free size-N', () => {
	const custom = [
		{ name: 'tight', multiplier: 1 },
		{ name: 'loose', multiplier: 2 },
	]
	assert.deepEqual(addLarger(custom).at(-1), { name: 'size-3', multiplier: 4 })
	const taken = [...custom, { name: 'size-4', multiplier: 3 }]
	assert.equal(addLarger(taken).at(-1)?.name, 'size-5')
})

test('nothing is smaller than a 0× stop', () => {
	assert.equal(canAddSmaller([{ name: 'none', multiplier: 0 }]), false)
	assert.equal(canAddSmaller(BORDER_PRESETS[0].stops), true)
})

test('a ladder knows which preset it is', () => {
	assert.equal(matchingPreset(SPACE_PRESETS[1].stops, SPACE_PRESETS), SPACE_PRESETS[1])
	assert.equal(matchingPreset(addLarger(SPACE_PRESETS[0].stops), SPACE_PRESETS), undefined)
})
