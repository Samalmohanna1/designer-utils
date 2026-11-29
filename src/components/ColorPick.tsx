import HexInput from './HexInput'
import { buttonClass } from './buttonStyles'

// One color the elevation preview takes, for one mode: a native picker, its
// hex beside it, and a toggle for the palette. The palette's swatches are
// drawn below all of a mode's colors (`paletteId`), one color's at a time,
// rather than under each picker, so opening one doesn't reflow its row.
const ColorPick: React.FC<{
	id: string
	// Shown above the picker: "Background".
	label: string
	// With its mode, for the hex field and the toggle: "Light background".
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
				aria-label={`${name} from palette`}
				title='Pick from palette'
				onClick={onToggle}
				className={buttonClass(open ? 'selected' : 'secondary', 'icon')}
			>
				{/* A palette: the swatches it opens. */}
				<svg
					xmlns='http://www.w3.org/2000/svg'
					viewBox='0 0 512 512'
					aria-hidden='true'
					className='w-4 h-4 fill-current'
				>
					<path d='M512 256c0 .9 0 1.8 0 2.7c-.4 36.5-33.6 61.3-70.1 61.3H344c-26.5 0-48 21.5-48 48c0 3.4 .4 6.7 1 9.9c2.1 10.2 6.5 20 10.8 29.9c6.1 13.8 12.1 27.5 12.1 42c0 31.8-21.6 60.7-53.4 62c-3.5 .1-7 .2-10.6 .2C114.6 512 0 397.4 0 256S114.6 0 256 0S512 114.6 512 256zM128 288a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zm0-96a32 32 0 1 0 0-64 32 32 0 1 0 0 64zM288 96a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zm96 96a32 32 0 1 0 0-64 32 32 0 1 0 0 64z' />
				</svg>
			</button>
		</div>
	</div>
)

export default ColorPick
