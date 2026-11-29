// A ladder: the named sizes a scale ships, each a multiple of that scale's
// base (the space unit, the base radius, the base border width). Space,
// radii, and borders each keep one, edited in place by LadderEditor and
// carried in the link as `name:multiplier,…`. Pure functions, no DOM.

import { sanitizeName } from './typeScale.ts'

export interface LadderStop {
	name: string
	multiplier: number
}

export type Ladder = readonly LadderStop[]

export interface LadderPreset {
	name: string
	stops: Ladder
}

// Enough for any naming scheme in use; a bound so a hand-edited link can't
// ask for thousands of variables.
export const MAX_STOPS = 16

const round3 = (n: number): number => Math.round(n * 1000) / 1000

// Why `name` can't go on stop `index`, or null when it can. Names are
// already export-safe (sanitizeName); this is about the ladder as a whole.
export const nameProblem = (
	name: string,
	stops: Ladder,
	index: number,
	reserved: readonly string[] = []
): string | null => {
	if (!name) return 'Needs a name'
	if (reserved.includes(name)) return `${name} is always included`
	if (stops.some((s, i) => i !== index && s.name === name)) {
		return `${name} is already used`
	}
	return null
}

export const encodeLadder = (stops: Ladder): string =>
	stops.map((s) => `${s.name}:${s.multiplier}`).join(',')

// Null unless every stop is valid — an export-safe name, unique and not
// reserved, and a finite, non-negative multiplier — and there are 1 to
// MAX_STOPS of them. All or nothing: half a ladder would ship a scale
// nobody made.
export const decodeLadder = (
	raw: string,
	reserved: readonly string[] = []
): LadderStop[] | null => {
	const pairs = raw.split(',')
	if (pairs.length < 1 || pairs.length > MAX_STOPS) return null
	const stops: LadderStop[] = []
	for (const pair of pairs) {
		const parts = pair.split(':')
		if (parts.length !== 2 || parts[1].trim() === '') return null
		const multiplier = Number(parts[1])
		if (!Number.isFinite(multiplier) || multiplier < 0) return null
		const name = sanitizeName(parts[0])
		if (nameProblem(name, stops, -1, reserved)) return null
		stops.push({ name, multiplier })
	}
	return stops
}

export const sameLadder = (a: Ladder, b: Ladder): boolean =>
	encodeLadder(a) === encodeLadder(b)

export const matchingPreset = (
	stops: Ladder,
	presets: readonly LadderPreset[]
): LadderPreset | undefined => presets.find((p) => sameLadder(p.stops, stops))

// The step between neighbours at one end, so a new stop keeps the ladder's
// rhythm (×1.5 on the space scale, ×2 on radii); ×2 when there's nothing to
// go on.
const stepAt = (a: LadderStop | undefined, b: LadderStop | undefined): number =>
	a && b && a.multiplier > 0 && b.multiplier > a.multiplier
		? b.multiplier / a.multiplier
		: 2

// T-shirt names step outward from the middle (s/m/l, or sm/md/lg for
// radii): xs → 2xs → 3xs, xl → 2xl. A numbered ladder (1, 2, 4…) keeps its
// name-to-multiplier ratio. Anything else gets `size-N`.
const LARGER: Record<string, string> = {
	s: 'm',
	m: 'l',
	l: 'xl',
	sm: 'md',
	md: 'lg',
	lg: 'xl',
}
const SMALLER: Record<string, string> = {
	l: 'm',
	m: 's',
	s: 'xs',
	lg: 'md',
	md: 'sm',
	sm: 'xs',
}

const tshirt = (name: string, direction: 'up' | 'down'): string | null => {
	const table = direction === 'up' ? LARGER : SMALLER
	if (table[name]) return table[name]
	const grow = direction === 'up' ? 'xl' : 'xs'
	const shrink = direction === 'up' ? 'xs' : 'xl'
	const outward = name.match(new RegExp(`^(\\d*)${grow}$`))
	if (outward) return `${(Number(outward[1]) || 1) + 1}${grow}`
	const inward = name.match(new RegExp(`^(\\d+)${shrink}$`))
	if (inward) {
		const n = Number(inward[1]) - 1
		return n <= 1 ? shrink : `${n}${shrink}`
	}
	return null
}

const nextName = (
	from: LadderStop,
	multiplier: number,
	direction: 'up' | 'down',
	stops: Ladder,
	reserved: readonly string[]
): string => {
	const free = (name: string | null): name is string =>
		!!name && nameProblem(name, stops, -1, reserved) === null
	const named = tshirt(from.name, direction)
	if (free(named)) return named
	if (/^\d+$/.test(from.name) && from.multiplier > 0) {
		// 0.5 has no export-safe spelling but 0-5.
		const numbered = sanitizeName(
			String(round3((Number(from.name) / from.multiplier) * multiplier))
		)
		if (free(numbered)) return numbered
	}
	for (let n = stops.length + 1; ; n++) {
		if (free(`size-${n}`)) return `size-${n}`
	}
}

export const canAddLarger = (stops: Ladder): boolean => stops.length < MAX_STOPS

// Smaller than a 0× stop is nothing at all.
export const canAddSmaller = (stops: Ladder): boolean =>
	stops.length < MAX_STOPS && (stops[0]?.multiplier ?? 1) > 0

// --- The smallest a stop can be ---
// A stop has to come to at least `floor` px on its base: a space or a radius
// under a pixel, or a border thinner than a hairline, draws as nothing (and
// "Add smaller" could otherwise halve its way to 0.01px).

// Why a stop can't be this multiple, or null.
export const stopFloorProblem = (
	multiplier: number,
	base: number,
	floor: number
): string | null => (multiplier * base < floor ? `Under ${floor}px` : null)

// Why the ladder can't sit on this base, or null: its smallest stop would
// come to less than the floor.
export const baseFloorProblem = (
	stops: Ladder,
	base: number,
	floor: number
): string | null => {
	const smallest = stops[0]
	return smallest && smallest.multiplier * base < floor
		? `${smallest.name} would be under ${floor}px`
		: null
}

export const addLarger = (
	stops: Ladder,
	reserved: readonly string[] = []
): LadderStop[] => {
	const last = stops[stops.length - 1]
	if (!last) return [{ name: 'm', multiplier: 1 }]
	const before = stops[stops.length - 2]
	const stepped =
		last.multiplier > 0 ? round3(last.multiplier * stepAt(before, last)) : 1
	// A step between whole multiples stays whole, so a ladder on a 4px base
	// stays on the 4px grid: Material 3's corners go from 28 to 48, not 49.
	const whole = [before, last].every((s) => !s || Number.isInteger(s.multiplier))
	const multiplier = whole
		? Math.max(Math.round(stepped), last.multiplier + 1)
		: stepped
	return [
		...stops,
		{ name: nextName(last, multiplier, 'up', stops, reserved), multiplier },
	]
}

export const addSmaller = (
	stops: Ladder,
	reserved: readonly string[] = []
): LadderStop[] => {
	const first = stops[0]
	if (!first) return [{ name: 'm', multiplier: 1 }]
	const multiplier = round3(first.multiplier / stepAt(first, stops[1]))
	return [
		{ name: nextName(first, multiplier, 'down', stops, reserved), multiplier },
		...stops,
	]
}
