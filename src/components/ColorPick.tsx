import { useMemo } from 'react'
import HexInput from './HexInput'
import PalettePicker from './PalettePicker'
import { colorUtils } from '../utils/colorUtils'

// A color kept as a hex: picked from the palette, or any color at all from
// the Custom row under the swatches. That's the shadow tints, which start
// on black, and black isn't a palette shade. The button names the shade
// the color is, or shows its hex.
const ColorPick: React.FC<{
	id: string
	// Shown above the button: "Shadow".
	label: string
	// With its mode: "Light shadow color".
	name: string
	palette: readonly { slug: string; color: string }[]
	value: string
	onChange: (hex: string) => void
	align?: 'start' | 'end'
}> = ({ id, label, name, palette, value, onChange, align }) => {
	const hex = value.toUpperCase()
	const shade = useMemo(() => {
		for (const { slug, color } of palette) {
			const at = colorUtils.generateShades(color).findIndex((h) => h.toUpperCase() === hex)
			if (at >= 0) return `${slug}-${colorUtils.shadeNumbers[at]}`
		}
		return null
	}, [palette, hex])

	return (
		<PalettePicker
			id={id}
			label={label}
			name={name}
			palette={palette}
			current={{ name: shade ?? hex, hex }}
			isSelected={(s) => s.hex.toUpperCase() === hex}
			onPick={(s) => onChange(s.hex.toUpperCase())}
			align={align}
		>
			<div className='flex items-center gap-3xs'>
				<label
					htmlFor={`${id}-custom`}
					className='mr-auto pr-2xs text-step--2 font-roboto-condensed font-bold'
				>
					Custom
				</label>
				<input
					id={`${id}-custom`}
					type='color'
					value={value}
					onChange={(e) => onChange(e.target.value.toUpperCase())}
					className='h-8 w-10 cursor-pointer rounded-sm border border-black-100 bg-cream-50'
				/>
				<HexInput
					id={`${id}-hex`}
					label={`${name} hex`}
					value={value}
					onChange={onChange}
					className='h-8 w-24'
				/>
			</div>
		</PalettePicker>
	)
}

export default ColorPick
