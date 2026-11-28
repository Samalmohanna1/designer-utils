import { useEffect, useState } from 'react'

const HEX = /^#[0-9A-F]{6}$/

// A hex text field that tolerates an in-progress, not-yet-valid value: only a
// complete #RRGGBB is committed, and the draft resyncs whenever the committed
// color changes from elsewhere (a picker, a swatch, a reset). Sizing comes
// from the caller so it can line up with whatever sits beside it.
const HexInput: React.FC<{
	id: string
	label: string
	value: string
	onChange: (hex: string) => void
	className?: string
}> = ({ id, label, value, onChange, className = '' }) => {
	const [draft, setDraft] = useState(value.toUpperCase())

	useEffect(() => {
		setDraft(value.toUpperCase())
	}, [value])

	return (
		<input
			type='text'
			id={id}
			aria-label={label}
			maxLength={7}
			placeholder='#hex'
			value={draft}
			onChange={(e) => {
				const raw = e.target.value.toUpperCase()
				const next = raw.startsWith('#') ? raw : `#${raw}`
				setDraft(next)
				if (HEX.test(next)) onChange(next)
			}}
			className={`px-2xs rounded-sm border border-black-100 bg-cream-50 text-step--2 font-mono focus:outline-hidden focus:ring-2 focus:ring-blue-600 ${className}`}
		/>
	)
}

export default HexInput
