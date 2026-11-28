import { useEffect, useState } from 'react'
import { buttonClass, inputClass } from './buttonStyles'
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
// A field's warning: the words in black-400 (the notice red only makes AA
// as text on the canvas), the state in the notice-colored icon and border.
const INVALID = 'aria-[invalid=true]:border-notice'

const Note: React.FC<{ id: string; children: React.ReactNode }> = ({
	id,
	children,
}) => (
	<p
		id={id}
		className='mt-3xs flex items-start gap-3xs text-step--2 leading-snug text-black-400'
	>
		<svg
			xmlns='http://www.w3.org/2000/svg'
			viewBox='0 0 512 512'
			aria-hidden='true'
			className='w-3 h-3 mt-[0.2em] shrink-0 fill-notice'
		>
			<path d='M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zm0-384c13.3 0 24 10.7 24 24V264c0 13.3-10.7 24-24 24s-24-10.7-24-24V152c0-13.3 10.7-24 24-24zM224 352a32 32 0 1 1 64 0 32 32 0 1 1 -64 0z' />
		</svg>
		{children}
	</p>
)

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
			{error && <Note id={`${id}-error`}>{error}</Note>}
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
						<th scope='col' className={`${HEAD} w-[5.25rem]`}>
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
					{stops.map((stop, i) => {
						const above = stops[i - 1]
						const outOfOrder = !!above && stop.multiplier <= above.multiplier
						const multiplierId = `${id}-multiplier-${i}`
						return (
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
									<input
										id={multiplierId}
										type='number'
										inputMode='decimal'
										min={0}
										step='any'
										value={stop.multiplier}
										aria-label={`${Noun} ${i + 1} multiplier`}
										aria-invalid={outOfOrder ? true : undefined}
										aria-describedby={
											outOfOrder ? `${multiplierId}-note` : undefined
										}
										onChange={(e) => {
											const v = parseFloat(e.target.value)
											if (Number.isFinite(v) && v >= 0) {
												setStop(i, { ...stop, multiplier: v })
											}
										}}
										className={`${inputClass('sm')} ${INVALID} w-18 font-mono tabular-nums`}
									/>
									{outOfOrder && (
										<Note id={`${multiplierId}-note`}>
											Not larger than {above.name}
										</Note>
									)}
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
						)
					})}
					{fixedEnd && fixed(fixedEnd)}
				</tbody>
			</table>

			<div className='flex flex-wrap gap-2xs'>
				<button
					type='button'
					onClick={() => onChange(addSmaller(stops, reserved))}
					disabled={!canAddSmaller(stops)}
					className={buttonClass('secondary')}
				>
					Add smaller<span className='sr-only'> {noun}</span>
				</button>
				<button
					type='button'
					onClick={() => onChange(addLarger(stops, reserved))}
					disabled={!canAddLarger(stops)}
					className={buttonClass('secondary')}
				>
					Add larger<span className='sr-only'> {noun}</span>
				</button>
			</div>
		</div>
	)
}

export default LadderEditor
