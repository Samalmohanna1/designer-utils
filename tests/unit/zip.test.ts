import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crc32, zipFiles } from '../../src/utils/zip.ts'
import {
	defaultPalette,
	systemTokenFiles,
	type SystemState,
} from '../../src/utils/systemExport.ts'
import { DEFAULT_TYPE_CONFIG } from '../../src/utils/typeScale.ts'
import { DEFAULT_GRID, DEFAULT_SPACE } from '../../src/utils/spaceScale.ts'
import { DEFAULT_FOUNDATIONS } from '../../src/utils/foundations.ts'

// Reads an archive back the way an unzipper does: find the end record, walk
// the central directory, and follow each entry to its local header.
const readZip = (bytes: Uint8Array) => {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	const decoder = new TextDecoder()
	const end = bytes.length - 22
	assert.equal(view.getUint32(end, true), 0x06054b50, 'end record')
	const count = view.getUint16(end + 10, true)
	let at = view.getUint32(end + 16, true)
	const entries: { path: string; contents: string; flags: number }[] = []
	for (let i = 0; i < count; i++) {
		assert.equal(view.getUint32(at, true), 0x02014b50, 'central header')
		const flags = view.getUint16(at + 8, true)
		const method = view.getUint16(at + 10, true)
		const crc = view.getUint32(at + 16, true)
		const size = view.getUint32(at + 20, true)
		const nameLength = view.getUint16(at + 28, true)
		const local = view.getUint32(at + 42, true)
		const path = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength))

		assert.equal(method, 0, `${path} is stored`)
		assert.equal(view.getUint32(local, true), 0x04034b50, 'local header')
		assert.equal(view.getUint32(local + 14, true), crc, `${path} local CRC`)
		const localName = view.getUint16(local + 26, true)
		const localExtra = view.getUint16(local + 28, true)
		const start = local + 30 + localName + localExtra
		const data = bytes.subarray(start, start + size)
		assert.equal(crc32(data), crc, `${path} CRC matches its data`)

		entries.push({ path, contents: decoder.decode(data), flags })
		at += 46 + nameLength
	}
	return entries
}

test('crc32 matches the standard check value', () => {
	assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926)
	assert.equal(crc32(new Uint8Array()), 0)
})

test('an archive reads back to the files that went in', () => {
	const files = [
		{ path: 'Color/Color-Light.json', contents: '{"a":1}' },
		{ path: 'Base/Base-Default.json', contents: '{"ü":"é"}' },
	]
	const entries = readZip(zipFiles(files, new Date(2026, 10, 27, 12, 30)))
	assert.deepEqual(
		entries.map(({ path, contents }) => ({ path, contents })),
		files
	)
	// Names are flagged UTF-8, so an accented scale name survives.
	for (const e of entries) assert.equal(e.flags & 0x0800, 0x0800)
})

test('an empty archive is just the end record', () => {
	const bytes = zipFiles([])
	assert.equal(bytes.length, 22)
	assert.deepEqual(readZip(bytes), [])
})

test('the Figma zip has a folder per collection and valid JSON in each', () => {
	const state: SystemState = {
		palette: defaultPalette(),
		type: DEFAULT_TYPE_CONFIG,
		space: DEFAULT_SPACE,
		grid: DEFAULT_GRID,
		foundations: DEFAULT_FOUNDATIONS,
	}
	const files = systemTokenFiles(state)
	const entries = readZip(
		zipFiles(files.map((f) => ({ path: f.path, contents: f.json })))
	)
	assert.deepEqual(
		[...new Set(entries.map((e) => e.path.split('/')[0]))],
		['Color', 'Responsive', 'Base']
	)
	for (const e of entries) assert.doesNotThrow(() => JSON.parse(e.contents))
})
