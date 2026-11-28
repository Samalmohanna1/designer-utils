import { CONTROL_HEIGHT } from './buttonStyles'

// A labeled number input wired to one config field, shared by every section.
// Empty/NaN keeps the last valid value so the field stays editable mid-typing.
// `hint` is one line under the input saying what the value *is* (screen
// readers get it through aria-describedby) — the explanation belongs at the
// field, not in a paragraph above the section.
const Field: React.FC<{
	id: string
	label: string
	unit?: string
	value: number
	min?: number
	max?: number
	step?: number
	hint?: React.ReactNode
	onChange: (v: number) => void
}> = ({ id, label, unit, value, min, max, step, hint, onChange }) => (
	<div className='space-y-3xs'>
		<label
			htmlFor={id}
			className='block text-step--2 font-roboto-condensed font-bold'
		>
			{label}
		</label>
		<div
			className={`${CONTROL_HEIGHT} flex items-center gap-3xs rounded-sm border border-black-100 bg-cream-50 px-2xs focus-within:ring-2 focus-within:ring-blue-600`}
		>
			<input
				id={id}
				type='number'
				inputMode='decimal'
				min={min}
				max={max}
				step={step}
				value={value}
				aria-describedby={hint ? `${id}-hint` : undefined}
				onChange={(e) => {
					const v = parseFloat(e.target.value)
					if (!Number.isNaN(v)) onChange(v)
				}}
				className='h-full w-full bg-transparent text-step--1 font-mono tabular-nums focus:outline-hidden'
			/>
			{unit && <span className='text-step--2 text-black-300'>{unit}</span>}
		</div>
		{hint && (
			<p id={`${id}-hint`} className='text-step--2 leading-snug'>
				{hint}
			</p>
		)}
	</div>
)

export default Field
