import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buttonClass } from './buttonStyles'
import { colorUtils } from '../utils/colorUtils'

export interface PaletteSwatch {
	scale: number
	shade: number
	name: string
	hex: string
}

// How close the open grid may come to the screen's edge.
const EDGE = 16

// A color from the palette: a button showing the current one, which opens
// every shade of every scale as a compact grid floating over the page, a
// row per scale from 50 to 900. The swatches used to unfold in place, a
// labeled row per scale, which pushed the preview down by most of its
// height and read as a wall of color. A pick, Esc, or a click or Tab away
// closes it; the arrow keys move through the grid.
const PalettePicker: React.FC<{
	id: string
	// Shown above the button: "Background", "Shadow".
	label: string
	// What's picked, naming the button and the grid: "Light shadow color".
	name: string
	palette: readonly { slug: string; color: string }[]
	// What the button shows: a shade's name, or a hex.
	current: { name: string; hex: string }
	isSelected: (swatch: PaletteSwatch) => boolean
	onPick: (swatch: PaletteSwatch) => void
	// Which edge of the button the grid lines up with.
	align?: 'start' | 'end'
	// Below the swatches: a way to a color the palette doesn't have.
	children?: React.ReactNode
}> = ({ id, label, name, palette, current, isSelected, onPick, align = 'start', children }) => {
	const [open, setOpen] = useState(false)
	// The swatch under the pointer or focus, named below the grid.
	const [shown, setShown] = useState<PaletteSwatch | null>(null)
	const wrapper = useRef<HTMLDivElement>(null)
	const button = useRef<HTMLButtonElement>(null)
	const panel = useRef<HTMLDivElement>(null)
	const grid = useRef<HTMLDivElement>(null)
	const panelId = `${id}-palette`

	const rows = useMemo(
		() =>
			palette.map(({ slug, color }, scale) => ({
				slug,
				swatches: colorUtils.generateShades(color).map((hex, i) => {
					const shade = colorUtils.shadeNumbers[i] as number
					return { scale, shade, name: `${slug}-${shade}`, hex }
				}),
			})),
		[palette]
	)
	const selected = rows.flatMap((r) => r.swatches).find(isSelected)
	const named = shown ?? selected

	const close = (refocus: boolean) => {
		setOpen(false)
		setShown(null)
		if (refocus) button.current?.focus()
	}

	// A press anywhere else closes it.
	useEffect(() => {
		if (!open) return
		const onDown = (e: PointerEvent) => {
			if (!wrapper.current?.contains(e.target as Node)) {
				setOpen(false)
				setShown(null)
			}
		}
		document.addEventListener('pointerdown', onDown)
		return () => document.removeEventListener('pointerdown', onDown)
	}, [open])

	// Kept on screen: the button can sit anywhere in a wrapped row, so a grid
	// lined up with it could run off a phone's edge.
	useLayoutEffect(() => {
		const el = panel.current
		if (!open || !el) return
		el.style.translate = ''
		const { left, right } = el.getBoundingClientRect()
		const over = right - (document.documentElement.clientWidth - EDGE)
		const shift = over > 0 ? -over : 0
		el.style.translate = `${Math.max(shift, EDGE - left)}px 0`
	}, [open])

	// Opening puts focus on the current pick, so the arrow keys start there.
	useEffect(() => {
		if (!open) return
		const at = grid.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
		;(at ?? grid.current?.querySelector<HTMLButtonElement>('button'))?.focus()
	}, [open])

	const perRow = colorUtils.shadeNumbers.length
	const moveFocus = (e: React.KeyboardEvent) => {
		const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow } as Record<string, number>)[e.key]
		if (step === undefined || !grid.current) return
		const swatches = [...grid.current.querySelectorAll<HTMLButtonElement>('button')]
		const next = swatches[swatches.indexOf(document.activeElement as HTMLButtonElement) + step]
		if (!next) return
		e.preventDefault()
		next.focus()
	}

	return (
		<div
			ref={wrapper}
			// A flex gap, not space-y: space-y would margin the button once
			// the grid follows it, nudging the preview down by that much.
			className='relative flex flex-col items-start gap-3xs'
			onKeyDown={(e) => {
				if (open && e.key === 'Escape') {
					e.stopPropagation()
					close(true)
				}
			}}
			onBlur={(e) => {
				// Tabbing out closes it. A blur to nothing (a native color
				// dialog taking the window) doesn't.
				const to = e.relatedTarget
				if (open && to instanceof Node && !wrapper.current?.contains(to)) close(false)
			}}
		>
			<span className='block text-step--2 font-roboto-condensed font-bold'>
				{label}
			</span>
			<button
				ref={button}
				id={id}
				type='button'
				aria-label={`${name} ${current.name}`}
				aria-expanded={open}
				aria-controls={open ? panelId : undefined}
				onClick={() => (open ? close(false) : setOpen(true))}
				className={buttonClass(open ? 'selected' : 'secondary', 'md')}
			>
				<span
					aria-hidden='true'
					className='w-4 h-4 shrink-0 rounded-xs border border-black-400'
					style={{ backgroundColor: current.hex }}
				/>
				<span className={current.name.startsWith('#') ? 'font-mono' : ''}>
					{current.name}
				</span>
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
			{open && (
				<div
					ref={panel}
					id={panelId}
					role='group'
					aria-label={`${name} from palette`}
					className={`absolute top-full z-30 mt-3xs w-max space-y-2xs rounded-lg border border-black-100 bg-cream-50 p-2xs text-black-500 shadow-lg ${
						align === 'end' ? 'right-0' : 'left-0'
					}`}
				>
					<div
						ref={grid}
						onKeyDown={moveFocus}
						onPointerLeave={() => setShown(null)}
						className='grid grid-cols-[5rem_repeat(10,1.25rem)] items-center gap-x-0.5 gap-y-1'
					>
						<span aria-hidden='true' />
						<span
							aria-hidden='true'
							className='col-span-10 flex justify-between text-step--2 text-black-400 font-mono'
						>
							<span>50</span>
							<span>900</span>
						</span>
						{rows.map((row) => [
							<span
								key={`${row.slug}-label`}
								title={row.slug}
								className='truncate pr-2xs text-step--2'
							>
								{row.slug}
							</span>,
							...row.swatches.map((s) => {
								const pressed = isSelected(s)
								return (
									<button
										key={s.name}
										type='button'
										aria-pressed={pressed}
										aria-label={`${s.name}, ${s.hex}`}
										onClick={() => {
											onPick(s)
											close(true)
										}}
										onPointerEnter={() => setShown(s)}
										onFocus={() => setShown(s)}
										className={`w-5 h-5 rounded-xs border border-black-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 ${
											pressed ? 'ring-2 ring-black-500 ring-offset-1 ring-offset-cream-50' : ''
										}`}
										style={{ backgroundColor: s.hex }}
									/>
								)
							}),
						])}
					</div>
					{/* The swatch's name, which the grid has no room to print. */}
					<p aria-hidden='true' className='min-h-[1.5em] text-step--2'>
						{named && (
							<>
								{named.name}{' '}
								<span className='font-mono text-black-400'>{named.hex}</span>
							</>
						)}
					</p>
					{children && (
						<div className='border-t border-black-100 pt-2xs'>{children}</div>
					)}
				</div>
			)}
		</div>
	)
}

export default PalettePicker
