import { useState } from 'react'
import HexInput from './HexInput'

interface ColorInputProps {
	color: string
	name: string
	autoName: string
	// The export/contrast slug after de-duping, passed only when it differs
	// from this scale's own name (i.e. de-duping renamed it). Shown in the name
	// field while idle so the user sees the real exported name (e.g. `blue-2`);
	// focusing the field reveals the editable name so a rename starts fresh.
	exportSlug?: string
	onColorChange: (color: string) => void
	onNameChange: (name: string) => void
}

const ColorInput: React.FC<ColorInputProps> = ({
	color,
	name,
	autoName,
	exportSlug,
	onColorChange,
	onNameChange,
}) => {
	// While the name field is idle and de-duping renamed this scale, show the
	// resolved export slug (e.g. `blue-2`) so it matches the exports/contrast.
	// On focus, swap to the editable name and select it so a rename starts
	// fresh rather than inheriting the derived `-2` suffix.
	const [nameFocused, setNameFocused] = useState(false)
	const showExportSlug = !nameFocused && exportSlug !== undefined

	const inputId = `color-${autoName}`

	// One width for the block: the name field fills it, and the hex field
	// takes what the swatch leaves, so both rows end on the same edge
	// whatever the (fluid) gap between swatch and hex comes to.
	return (
		<div className='w-36 space-y-3xs'>
			<label htmlFor={`name-${inputId}`} className='sr-only'>
				Color name
			</label>
			<input
				type='text'
				id={`name-${inputId}`}
				className='h-8 w-full px-2xs rounded-sm border border-black-100 bg-cream-50 text-step--2 focus:outline-hidden focus:ring-2 focus:ring-blue-600'
				placeholder={autoName}
				value={showExportSlug ? exportSlug : name}
				onFocus={(e) => {
					setNameFocused(true)
					// Select after React swaps the value to the editable name,
					// so the first keystroke replaces it (rename starts fresh).
					const el = e.target
					requestAnimationFrame(() => el.select())
				}}
				onBlur={() => setNameFocused(false)}
				onChange={(e) => onNameChange(e.target.value)}
			/>

			<div className='flex items-center gap-3xs'>
				<label htmlFor={inputId} className='sr-only'>
					Color picker
				</label>
				<div className='rounded-full overflow-hidden border border-black-100 w-8 h-8 relative shrink-0'>
					<input
						type='color'
						id={inputId}
						aria-label='Color picker'
						className='h-16 w-16 cursor-pointer absolute origin-center left-[-16px] top-[-16px]'
						value={color}
						onChange={(e) =>
							onColorChange(e.target.value.toUpperCase())
						}
					/>
				</div>
				<HexInput
					id={`hex-${inputId}`}
					label='Hex code'
					value={color}
					onChange={onColorChange}
					className='h-8 min-w-0 flex-1'
				/>
			</div>
		</div>
	)
}

export default ColorInput
