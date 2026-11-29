import { useEffect, useState } from 'react'
import FieldNote from './FieldNote'
import { CONTROL_HEIGHT } from './buttonStyles'

// A labeled number input wired to one config field, shared by every section.
// `hint` is one line under the input saying what the value *is* (screen
// readers get it through aria-describedby) — the explanation belongs at the
// field, not in a paragraph above the section.
//
// The field shows what's typed but commits only a value it can take: within
// `min` and `max`, and passing `check` (a section's own math — a container
// no wider than its screen, say). Otherwise it says why, and leaving the
// field puts the last good value back. Empty or half-typed ("1.") commits
// nothing, so the field stays editable mid-typing.
const Field: React.FC<{
	id: string
	label: string
	unit?: string
	value: number
	min?: number
	max?: number
	step?: number
	hint?: React.ReactNode
	check?: (v: number) => string | null
	onChange: (v: number) => void
}> = ({ id, label, unit, value, min, max, step, hint, check, onChange }) => {
	const [draft, setDraft] = useState(String(value))
	useEffect(() => {
		setDraft((d) => (parseFloat(d) === value ? d : String(value)))
	}, [value])

	const problemFor = (v: number): string | null => {
		if (min !== undefined && v < min) return `At least ${min}${unit ?? ''}`
		if (max !== undefined && v > max) return `At most ${max}${unit ?? ''}`
		return check?.(v) ?? null
	}
	const typed = parseFloat(draft)
	const problem =
		Number.isNaN(typed) || typed === value ? null : problemFor(typed)
	const describedBy =
		[problem && `${id}-problem`, hint && `${id}-hint`]
			.filter(Boolean)
			.join(' ') || undefined

	return (
		<div className='space-y-3xs'>
			<label
				htmlFor={id}
				className='block text-step--2 font-roboto-condensed font-bold'
			>
				{label}
			</label>
			<div
				className={`${CONTROL_HEIGHT} flex items-center gap-3xs rounded-sm border ${problem ? 'border-notice' : 'border-black-100'} bg-cream-50 px-2xs focus-within:ring-2 focus-within:ring-blue-600`}
			>
				<input
					id={id}
					type='number'
					inputMode='decimal'
					min={min}
					max={max}
					step={step}
					value={draft}
					aria-invalid={problem ? true : undefined}
					aria-describedby={describedBy}
					onChange={(e) => {
						setDraft(e.target.value)
						const v = parseFloat(e.target.value)
						if (!Number.isNaN(v) && v !== value && !problemFor(v)) onChange(v)
					}}
					onBlur={() => setDraft(String(value))}
					className='h-full w-full bg-transparent text-step--1 font-mono tabular-nums focus:outline-hidden'
				/>
				{unit && <span className='text-step--2 text-black-400'>{unit}</span>}
			</div>
			{problem && <FieldNote id={`${id}-problem`}>{problem}</FieldNote>}
			{hint && (
				<p id={`${id}-hint`} className='text-step--2 leading-snug'>
					{hint}
				</p>
			)}
		</div>
	)
}

export default Field
