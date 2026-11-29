import HexInput from './HexInput'
import { buttonClass } from './buttonStyles'

// One mode's elevation shadow color: a native picker, its hex beside it,
// and a toggle for the palette, whose swatches the section draws below the
// mode's row (`paletteId`) rather than under the picker, so opening it
// doesn't reflow the row.
const ColorPick: React.FC<{
	id: string
	// Shown above the picker: "Shadow".
	label: string
	// With its mode, for the hex field and the toggle: "Light shadow color".
	name: string
	value: string
	open: boolean
	paletteId: string
	onToggle: () => void
	onChange: (hex: string) => void
}> = ({ id, label, name, value, open, paletteId, onToggle, onChange }) => (
	<div className='space-y-3xs'>
		<label
			htmlFor={id}
			className='block text-step--2 font-roboto-condensed font-bold'
		>
			{label}
		</label>
		<div className='flex items-center gap-3xs'>
			<input
				id={id}
				type='color'
				value={value}
				onChange={(e) => onChange(e.target.value.toUpperCase())}
				className='h-9 w-12 cursor-pointer rounded-sm border border-black-100 bg-cream-50'
			/>
			<HexInput
				id={`${id}-hex`}
				label={`${name} hex`}
				value={value}
				onChange={onChange}
				className='h-9 w-24'
			/>
			<button
				type='button'
				aria-expanded={open}
				aria-controls={open ? paletteId : undefined}
				onClick={onToggle}
				className={buttonClass(open ? 'selected' : 'secondary', 'md')}
			>
				Pick from palette<span className='sr-only'> for the {name}</span>
				<svg
					xmlns='http://www.w3.org/2000/svg'
					viewBox='0 0 320 512'
					aria-hidden='true'
					className={`w-2 h-2 fill-current transition-transform ${
						open ? '-rotate-90' : 'rotate-90'
					}`}
				>
					<path d='M310.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L242.7 256 73.4 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z' />
				</svg>
			</button>
		</div>
	</div>
)

export default ColorPick
