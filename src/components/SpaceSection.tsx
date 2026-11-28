import { useMemo } from 'react'
import Field from './Field'
import MoreInfo from './MoreInfo'
import SectionHeading from './SectionHeading'
import SubHeading from './SubHeading'
import { buttonClass } from './buttonStyles'
import { pxToRem } from '../utils/typeScale'
import {
	generateSpaceSizes,
	generateSpacePairs,
	computeGrid,
	px,
	type SpaceConfig,
	type GridConfig,
} from '../utils/spaceScale'

const TABLE_HEAD =
	'text-step--2 font-roboto-condensed uppercase tracking-tight text-black-300'

// The space & grid section: state lives in DesignSystemApp; viewport anchors
// come from the shared viewport control. `previewColor` is the user's first
// scale, so the previews show their system rather than the site's blue.
const SpaceSection: React.FC<{
	space: SpaceConfig
	grid: GridConfig
	previewColor: string
	onSpaceChange: (next: SpaceConfig) => void
	onGridChange: (next: GridConfig) => void
}> = ({ space, grid, previewColor, onSpaceChange, onGridChange }) => {
	const setSpaceField = (key: keyof SpaceConfig, value: number) =>
		onSpaceChange({ ...space, [key]: value })
	const setGridField = <K extends keyof GridConfig>(
		key: K,
		value: GridConfig[K]
	) => onGridChange({ ...grid, [key]: value })

	const sizes = useMemo(() => generateSpaceSizes(space), [space])
	const pairs = useMemo(() => generateSpacePairs(space), [space])
	const gridResult = useMemo(() => computeGrid(grid), [grid])

	// Largest size's max, to scale the preview swatches proportionally.
	const maxPreview = sizes[sizes.length - 1].maxSize
	// The pair bar's tapered middle.
	const faded = `color-mix(in srgb, ${previewColor} 40%, transparent)`

	return (
		<>
			<SectionHeading section='space'>Space &amp; Grid</SectionHeading>
			<p className='text-step--1 mb-2xs max-w-prose'>
				Spacing that grows with the screen. Mobile and desktop become two
				modes in Figma.
			</p>
			<MoreInfo summary='How the space scale works'>
				<p>
					Every size is the <strong>space unit</strong> times a
					multiplier: <code>3xs</code> is ¼ of <code>s</code>,{' '}
					<code>3xl</code> is 6×. A 16px unit puts the mobile sizes on a
					4/8px grid (4, 8, 12, 16, 24…).
				</p>
				<p>
					Set a bigger unit for desktop and every size grows smoothly
					between the two screen widths, so layouts open up on large
					screens without extra breakpoints. Set both the same for fixed
					spacing.
				</p>
			</MoreInfo>

			<section className='mb-l'>
				<div className='grid gap-s sm:grid-cols-2 max-w-lg'>
					<Field
						id='space-min-base'
						label='Space unit · mobile'
						unit='px'
						min={1}
						value={space.minBase}
						hint={
							<>
								The <code>s</code> size at {space.minViewport}px. Every
								other size is a multiple of it.
							</>
						}
						onChange={(v) => setSpaceField('minBase', v)}
					/>
					<Field
						id='space-max-base'
						label='Space unit · desktop'
						unit='px'
						min={1}
						value={space.maxBase}
						hint={`Grows to this by ${space.maxViewport}px. Match mobile for fixed spacing.`}
						onChange={(v) => setSpaceField('maxBase', v)}
					/>
				</div>
			</section>

			<SubHeading>Space scale</SubHeading>
			<section className='mb-l'>
				<div className='grid grid-cols-[auto_auto_1fr_1fr] gap-x-s gap-y-2xs items-center'>
					<span className={TABLE_HEAD}>Size</span>
					<span className={TABLE_HEAD}>× s</span>
					<span className={TABLE_HEAD}>Mobile</span>
					<span className={TABLE_HEAD}>Desktop</span>
					{sizes.map((s) => (
						<SizeRow
							key={s.label}
							size={s}
							maxPreview={maxPreview}
							color={previewColor}
						/>
					))}
				</div>
			</section>

			<SubHeading>Space pairs</SubHeading>
			<p className='text-step--2 mb-s max-w-prose'>
				Each pair grows from one size on mobile to the next size up on
				desktop — for spacing that should open up more than the scale
				alone, like section padding.
			</p>
			<section className='mb-l'>
				<ul className='space-y-s'>
					{pairs.map((p) => (
						<li key={p.label} className='space-y-3xs'>
							<div className='flex items-baseline justify-between text-step--2'>
								<span className='font-roboto-condensed font-bold uppercase tracking-tight'>
									{p.from} → {p.to}
								</span>
								<span className='text-black-300 font-mono tabular-nums'>
									{px(p.minSize)} → {px(p.maxSize)}
								</span>
							</div>
							{/* gradient bar: min block, taper, max block. End-block
							    widths are capped so the bar can't overflow on narrow
							    screens or with large bases. */}
							<div className='flex items-center overflow-hidden'>
								<span
									className='h-6 rounded-xs shrink-0'
									style={{
										width: `${Math.min(p.minSize, 96)}px`,
										backgroundColor: previewColor,
									}}
								/>
								<span
									className='h-3 grow min-w-[12px]'
									style={{ backgroundColor: faded }}
								/>
								<span
									className='h-6 rounded-xs shrink-0'
									style={{
										width: `${Math.min(p.maxSize, 96)}px`,
										backgroundColor: previewColor,
									}}
								/>
							</div>
						</li>
					))}
				</ul>
			</section>

			<SubHeading>Layout grid</SubHeading>
			<section className='space-y-s'>
				<div className='grid gap-s sm:grid-cols-2 lg:grid-cols-4'>
					<Field
						id='grid-container'
						label='Max content width'
						unit='px'
						min={0}
						value={grid.containerMax}
						hint='The container stops growing here.'
						onChange={(v) => setGridField('containerMax', v)}
					/>
					<Field
						id='grid-min-gutter'
						label='Gutter · mobile'
						unit='px'
						min={0}
						value={grid.minGutter}
						hint='Space between columns, and at each edge.'
						onChange={(v) => setGridField('minGutter', v)}
					/>
					<Field
						id='grid-max-gutter'
						label='Gutter · desktop'
						unit='px'
						min={0}
						value={grid.maxGutter}
						onChange={(v) => setGridField('maxGutter', v)}
					/>
					<Field
						id='grid-columns'
						label='Columns'
						min={1}
						step={1}
						value={grid.columns}
						onChange={(v) =>
							setGridField('columns', Math.max(1, Math.round(v)))
						}
					/>
				</div>

				<div className='grid grid-cols-[auto_1fr_1fr] gap-x-s gap-y-2xs text-step--1'>
					<span className='font-roboto-condensed font-bold'>Width</span>
					<span className='font-roboto-condensed font-bold'>Mobile</span>
					<span className='font-roboto-condensed font-bold'>Desktop</span>

					<span>Container</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.minContainer)}
					</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.maxContainer)}
					</span>

					<span>Gutter</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.minGutter)}
					</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.maxGutter)}
					</span>

					<span>Column</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.minColumn)}
						{grid.roundMinColumn !== 'none' && (
							<span className='text-black-300'>
								{' '}
								→ {px(gridResult.minColumnRounded)}
							</span>
						)}
					</span>
					<span className='font-mono tabular-nums'>
						{px(gridResult.maxColumn)}
					</span>
				</div>

				<div className='flex flex-wrap items-center gap-2xs text-step--2'>
					<span>Round the mobile column to whole pixels:</span>
					{(['none', 'down', 'up'] as const).map((r) => (
						<button
							key={r}
							type='button'
							onClick={() => setGridField('roundMinColumn', r)}
							aria-pressed={grid.roundMinColumn === r}
							className={buttonClass(
								grid.roundMinColumn === r ? 'selected' : 'secondary'
							)}
						>
							{r === 'none' ? 'Off' : r}
						</button>
					))}
				</div>
			</section>
		</>
	)
}

// One size row: label, multiplier, then mobile / desktop each with a
// proportional swatch (capped so the biggest size doesn't overflow).
const SizeRow: React.FC<{
	size: ReturnType<typeof generateSpaceSizes>[number]
	maxPreview: number
	color: string
}> = ({ size, maxPreview, color }) => {
	const cap = 120 // px ceiling for the largest swatch
	const scale = (n: number) => Math.min(n, (n / maxPreview) * cap)
	return (
		<>
			<span className='font-roboto-condensed font-bold uppercase text-step--1'>
				{size.label}
			</span>
			<span className='text-step--2 font-mono tabular-nums'>
				{size.multiplier}×
			</span>
			{[size.minSize, size.maxSize].map((n, i) => (
				<div key={i} className='space-y-3xs'>
					<span className='block text-step--2 text-black-400 font-mono tabular-nums'>
						{px(n)} · {pxToRem(n)}
					</span>
					<span
						className='block rounded-xs'
						style={{
							width: `${scale(n)}px`,
							height: `${scale(n)}px`,
							backgroundColor: color,
						}}
					/>
				</div>
			))}
		</>
	)
}

export default SpaceSection
