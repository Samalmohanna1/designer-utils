import { useEffect, useState } from 'react'
import { buttonClass, inputClass } from './buttonStyles'
import FieldNote from './FieldNote'
import { CLOSE_PATH } from './icons'
import { sanitizeName } from '../utils/typeScale'
import {
	addLarger,
	addSmaller,
	canAddLarger,
	canAddSmaller,
	matchingPreset,
	nameProblem,
	type Ladder,
	type LadderPreset,
	type LadderStop,
} from '../utils/ladder'

const HEAD =
	'pb-3xs pr-2xs text-left align-bottom text-step--2 font-roboto-condensed font-normal uppercase tracking-tight text-black-400'
const CELL = 'py-3xs pr-2xs align-middle'
// A field that won't take what's typed: its border in the notice color (the
// words are in a FieldNote).
const INVALID = 'aria-[invalid=true]:border-notice'

// A row every system has and nobody edits (a radius's none and full).
export interface FixedRow {
	name: string
	note: string
	cells: React.ReactNode
}

// One stop's name. The field shows what's typed and commits only an
// export-safe name no other stop has, saying why when it can't; leaving the
// field drops whatever didn't commit.
const StopName: React.FC<{
	id: string
	label: string
	value: string
	problem: (name: string) => string | null
	onChange: (name: string) => void
}> = ({ id, label, value, problem, onChange }) => {
	const [draft, setDraft] = useState(value)
	useEffect(() => {
		setDraft((d) => (sanitizeName(d) === value ? d : value))
	}, [value])
	const typed = sanitizeName(draft)
	const error = typed === value ? null : problem(typed)
	return (
		<>
			<input
				id={id}
				type='text'
				value={draft}
				aria-label={label}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-error` : undefined}
				onChange={(e) => {
					setDraft(e.target.value)
					const name = sanitizeName(e.target.value)
					if (name !== value && !problem(name)) onChange(name)
				}}
				onBlur={() => setDraft(value)}
				className={`${inputClass('sm')} ${INVALID} w-20 font-mono`}
			/>
			{error && <FieldNote id={`${id}-error`}>{error}</FieldNote>}
		</>
	)
}

// One stop's multiple of the base. Like the name, the field shows what's
// typed but commits only a multiple that makes sense — larger than the stop
// above, smaller than the one below, and not under the ladder's floor — and
// says why otherwise; leaving the field puts the last good one back. (It
// used to commit anything and only note an out-of-order one, so a ladder
// could be typed into an order, or a size, that meant nothing.)
const StopMultiplier: React.FC<{
	id: string
	label: string
	value: number
	problem: (multiplier: number) => string | null
	onChange: (multiplier: number) => void
}> = ({ id, label, value, problem, onChange }) => {
	const [draft, setDraft] = useState(String(value))
	useEffect(() => {
		setDraft((d) => (parseFloat(d) === value ? d : String(value)))
	}, [value])
	const typed = parseFloat(draft)
	const error = Number.isNaN(typed) || typed === value ? null : problem(typed)
	return (
		<>
			<input
				id={id}
				type='number'
				inputMode='decimal'
				min={0}
				step='any'
				value={draft}
				aria-label={label}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-note` : undefined}
				onChange={(e) => {
					setDraft(e.target.value)
					const v = parseFloat(e.target.value)
					if (!Number.isNaN(v) && v !== value && !problem(v)) onChange(v)
				}}
				onBlur={() => setDraft(String(value))}
				className={`${inputClass('sm')} ${INVALID} w-20 font-mono tabular-nums`}
			/>
			{error && <FieldNote id={`${id}-note`}>{error}</FieldNote>}
		</>
	)
}

// A scale's named sizes as an editable table: each row's name and
// multiplier, what it comes to (the caller's cells), and a remove button;
// a preset menu above and add buttons at both ends below. Shared by space,
// radii, and borders, and laid out on the preview canvas, so a row and its
// result are the same line rather than a list in the rail and a copy of it
// beside.
const LadderEditor: React.FC<{
	id: string
	// What the table is ("Space sizes"): its caption and the preset menu's
	// accessible name.
	label: string
	// One stop, for the field names: "Size 3 name", "Add larger size".
	noun: string
	stops: Ladder
	onChange: (next: Ladder) => void
	presets: readonly LadderPreset[]
	// Names that a fixed row already uses.
	reserved?: readonly string[]
	// Any further reason stop `index` can't be called `name` (space: a
	// pair already has it).
	nameCheck?: (name: string, index: number) => string | null
	// Why a stop can't be this multiple of the base beyond its order: too
	// small to draw (ladder.stopFloorProblem). Also keeps "Add smaller" from
	// adding one.
	stopCheck?: (multiplier: number) => string | null
	multiplierHeader: string
	valueHeaders: readonly string[]
	// One <td> per value header.
	renderValues: (stop: LadderStop, index: number) => React.ReactNode
	fixedStart?: FixedRow
	fixedEnd?: FixedRow
}> = ({
	id,
	label,
	noun,
	stops,
	onChange,
	presets,
	reserved = [],
	nameCheck,
	stopCheck,
	multiplierHeader,
	valueHeaders,
	renderValues,
	fixedStart,
	fixedEnd,
}) => {
	const preset = matchingPreset(stops, presets)
	const Noun = noun.charAt(0).toUpperCase() + noun.slice(1)
	const setStop = (index: number, next: LadderStop) =>
		onChange(stops.map((s, i) => (i === index ? next : s)))
	const multiplierProblem = (index: number, v: number): string | null => {
		const above = stops[index - 1]
		const below = stops[index + 1]
		if (above && v <= above.multiplier) return `Not larger than ${above.name}`
		if (below && v >= below.multiplier) return `Not smaller than ${below.name}`
		return v <= 0 ? 'Larger than 0' : (stopCheck?.(v) ?? null)
	}
	const smaller = addSmaller(stops, reserved)
	const larger = addLarger(stops, reserved)
	const canSmaller = canAddSmaller(stops) && !stopCheck?.(smaller[0].multiplier)
	const canLarger = canAddLarger(stops) && !stopCheck?.(larger[larger.length - 1].multiplier)

	const fixed = (row: FixedRow) => (
		<tr>
			<td className={`${CELL} pl-xs font-mono text-step--2`}>{row.name}</td>
			<td className={`${CELL} pl-xs font-mono text-step--2 text-black-400`}>
				{row.note}
			</td>
			{row.cells}
			<td className={CELL} />
		</tr>
	)

	return (
		<div className='space-y-2xs'>
			<div className='flex flex-wrap items-center justify-end gap-2xs'>
				<label
					htmlFor={`${id}-preset`}
					className='text-step--2 font-roboto-condensed'
				>
					<span className='sr-only'>{label} </span>Preset
				</label>
				<select
					id={`${id}-preset`}
					value={preset?.name ?? ''}
					onChange={(e) => {
						const next = presets.find((p) => p.name === e.target.value)
						if (next) onChange(next.stops)
					}}
					className={inputClass('sm')}
				>
					{!preset && <option value=''>Custom</option>}
					{presets.map((p) => (
						<option key={p.name} value={p.name}>
							{p.name}
						</option>
					))}
				</select>
			</div>

			{/* Fixed layout: the fields' columns are set, and the value columns
			    share what's left, so a swatch shrinks with a phone's width
			    instead of pushing the table past it. */}
			<table className='w-full table-fixed'>
				<caption className='sr-only'>{label}</caption>
				<thead>
					<tr>
						<th scope='col' className={`${HEAD} w-[5.75rem]`}>
							Name
						</th>
						<th scope='col' className={`${HEAD} w-[5.75rem]`}>
							{multiplierHeader}
						</th>
						{valueHeaders.map((h) => (
							<th key={h} scope='col' className={HEAD}>
								{h}
							</th>
						))}
						<th scope='col' className={`${HEAD} w-[2.75rem]`}>
							<span className='sr-only'>Remove</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{fixedStart && fixed(fixedStart)}
					{/* Keyed by position: a stop's name is what's being edited, so
					    it can't be the key; each field resyncs to its row's value
					    when a stop is added above it. */}
					{stops.map((stop, i) => (
						<tr key={i}>
							<td className={CELL}>
								<StopName
									id={`${id}-name-${i}`}
									label={`${Noun} ${i + 1} name`}
									value={stop.name}
									problem={(name) =>
										nameProblem(name, stops, i, reserved) ??
										nameCheck?.(name, i) ??
										null
									}
									onChange={(name) => setStop(i, { ...stop, name })}
								/>
							</td>
							<td className={CELL}>
								<StopMultiplier
									id={`${id}-multiplier-${i}`}
									label={`${Noun} ${i + 1} multiplier`}
									value={stop.multiplier}
									problem={(v) => multiplierProblem(i, v)}
									onChange={(multiplier) => setStop(i, { ...stop, multiplier })}
								/>
							</td>
							{renderValues(stop, i)}
							<td className={CELL}>
								<button
									type='button'
									onClick={() => onChange(stops.filter((_, j) => j !== i))}
									disabled={stops.length === 1}
									aria-label={`Remove ${stop.name}`}
									title={`Remove ${stop.name}`}
									className={buttonClass('ghost', 'icon')}
								>
									<svg
										xmlns='http://www.w3.org/2000/svg'
										viewBox='0 0 384 512'
										aria-hidden='true'
										className='w-3 h-3 fill-current'
									>
										<path d={CLOSE_PATH} />
									</svg>
								</button>
							</td>
						</tr>
					))}
					{fixedEnd && fixed(fixedEnd)}
				</tbody>
			</table>

			<div className='flex flex-wrap gap-2xs'>
				<button
					type='button'
					onClick={() => onChange(smaller)}
					disabled={!canSmaller}
					className={buttonClass('secondary')}
				>
					Add smaller<span className='sr-only'> {noun}</span>
				</button>
				<button
					type='button'
					onClick={() => onChange(larger)}
					disabled={!canLarger}
					className={buttonClass('secondary')}
				>
					Add larger<span className='sr-only'> {noun}</span>
				</button>
			</div>
		</div>
	)
}

export default LadderEditor
