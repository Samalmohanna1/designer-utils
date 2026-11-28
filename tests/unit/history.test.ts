import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
	COALESCE_MS,
	HISTORY_LIMIT,
	createHistory,
	record,
	redo,
	undo,
} from '../../src/utils/history.ts'

test('an edit can be undone and redone', () => {
	let h = createHistory('a')
	h = record(h, 'b', 1_000)
	assert.deepEqual(h.past, ['a'])
	h = undo(h)
	assert.equal(h.present, 'a')
	assert.deepEqual(h.future, ['b'])
	h = redo(h)
	assert.equal(h.present, 'b')
	assert.deepEqual(h.past, ['a'])
})

test('edits in quick succession are one step', () => {
	// Typing 1, 12, 120 into a field undoes back to where it started.
	let h = createHistory('')
	h = record(h, '1', 1_000)
	h = record(h, '12', 1_000 + COALESCE_MS - 1)
	h = record(h, '120', 1_000 + 2 * COALESCE_MS - 2)
	assert.deepEqual(h.past, [''])
	assert.equal(undo(h).present, '')
})

test('a pause starts a new step', () => {
	let h = createHistory('a')
	h = record(h, 'b', 1_000)
	h = record(h, 'c', 1_000 + COALESCE_MS + 1)
	assert.deepEqual(h.past, ['a', 'b'])
})

test('the first edit after an undo is its own step, however soon', () => {
	let h = createHistory('a')
	h = record(h, 'b', 1_000)
	h = undo(h)
	h = record(h, 'c', 1_001)
	assert.deepEqual(h.past, ['a'])
	assert.equal(undo(h).present, 'a')
})

test('a new edit drops what was undone', () => {
	let h = createHistory('a')
	h = record(h, 'b', 1_000)
	h = undo(h)
	h = record(h, 'c', 5_000)
	assert.deepEqual(h.future, [])
	assert.equal(redo(h), h, 'nothing to redo')
})

test('undo and redo at the ends change nothing', () => {
	const h = createHistory('a')
	assert.equal(undo(h), h)
	assert.equal(redo(h), h)
	assert.equal(record(h, 'a', 1_000), h, 'recording the same value is not an edit')
})

test('history keeps the most recent steps only', () => {
	let h = createHistory(0)
	for (let i = 1; i <= HISTORY_LIMIT + 20; i++) {
		h = record(h, i, i * (COALESCE_MS + 1))
	}
	assert.equal(h.past.length, HISTORY_LIMIT)
	assert.equal(h.past[h.past.length - 1], HISTORY_LIMIT + 19)
})
