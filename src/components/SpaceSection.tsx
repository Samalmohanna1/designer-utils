import { useMemo } from 'react'
import Field from './Field'
import MoreInfo from './MoreInfo'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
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
	type GridResult,
} from '../utils/spaceScale'

const TABLE_HEAD =
	'text-step--2 font-roboto-condensed uppercase tracking-tight text-black-400'

// A small label over each part of a canvas ("Sizes", "Pairs").
const CANVAS_LABEL =
	'text-step--2 font-roboto-condensed font-bold uppercase tracking-tight mb-2xs'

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

			<SplitLayout
				previewLabel='Space scale preview'
				controls={
					<>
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
					</>
				}
			>
				<h3 className={CANVAS_LABEL}>Sizes</h3>
				<div className='grid grid-cols-[auto_auto_1fr_1fr] gap-x-s gap-y-2xs items-center mb-m'>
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

				<h3 className={CANVAS_LABEL}>Pairs</h3>
				<p className='text-step--2 mb-s max-w-prose'>
					Each pair grows from one size on mobile to the next size up on
					desktop — for spacing that should open up more than the scale
					alone, like section padding.
				</p>
				<ul className='space-y-s'>
					{pairs.map((p) => (
						<li key={p.label} className='space-y-3xs'>
							<div className='flex items-baseline justify-between text-step--2'>
								<span className='font-roboto-condensed font-bold uppercase tracking-tight'>
									{p.from} → {p.to}
								</span>
								<span className='text-black-400 font-mono tabular-nums'>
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
			</SplitLayout>

			<div className='mt-xl'>
				<SubHeading>Layout grid</SubHeading>
				<SplitLayout
					previewLabel='Layout grid preview'
					controls={
						<>
							<Field
								id='grid-container'
								label='Max content width'
								unit='px'
								min={0}
								value={grid.containerMax}
								hint='The container stops growing here.'
								onChange={(v) => setGridField('containerMax', v)}
							/>
							<div className='grid grid-cols-2 gap-2xs'>
								<Field
									id='grid-min-gutter'
									label='Gutter · mobile'
									unit='px'
									min={0}
									value={grid.minGutter}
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
							</div>
							<p className='text-step--2 leading-snug -mt-2xs'>
								Space between columns, and at each edge.
							</p>
							<div className='w-32'>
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
							<fieldset>
								<legend className='text-step--2 font-roboto-condensed font-bold mb-3xs'>
									Round the mobile column to whole pixels
								</legend>
								<div className='flex flex-wrap gap-3xs'>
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
							</fieldset>
						</>
					}
				>
					<div className='space-y-s mb-m'>
						<ColumnDiagram
							label={`Mobile · ${px(gridResult.minContainer)}`}
							container={gridResult.minContainer}
							gutter={gridResult.minGutter}
							columns={gridResult.columns}
							color={previewColor}
						/>
						<ColumnDiagram
							label={`Desktop · ${px(gridResult.maxContainer)}`}
							container={gridResult.maxContainer}
							gutter={gridResult.maxGutter}
							columns={gridResult.columns}
							color={previewColor}
						/>
					</div>
					<GridTable result={gridResult} grid={grid} />
				</SplitLayout>
			</div>
		</>
	)
}

// One screen's columns, drawn to scale: a gutter at each edge and between
// columns, so you can see the rhythm the numbers describe.
const ColumnDiagram: React.FC<{
	label: string
	container: number
	gutter: number
	columns: number
	color: string
}> = ({ label, container, gutter, columns, color }) => {
	const inner = Math.max(1, container - 2 * gutter)
	return (
		<figure>
			<figcaption className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight mb-3xs'>
				{label}
			</figcaption>
			<div
				aria-hidden='true'
				className='rounded-sm border border-black-100 bg-cream-50 py-2xs'
				style={{ paddingInline: `${(gutter / container) * 100}%` }}
			>
				<div
					className='grid h-10'
					style={{
						gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
						columnGap: `${(gutter / inner) * 100}%`,
					}}
				>
					{Array.from({ length: columns }, (_, i) => (
						<span
							key={i}
							className='rounded-xs'
							style={{
								backgroundColor: `color-mix(in srgb, ${color} 55%, transparent)`,
							}}
						/>
					))}
				</div>
			</div>
		</figure>
	)
}

// Container, gutter, and column at each screen width.
const GridTable: React.FC<{ result: GridResult; grid: GridConfig }> = ({
	result,
	grid,
}) => (
	<div className='grid grid-cols-[auto_1fr_1fr] gap-x-s gap-y-2xs text-step--1'>
		<span className={TABLE_HEAD}>Width</span>
		<span className={TABLE_HEAD}>Mobile</span>
		<span className={TABLE_HEAD}>Desktop</span>

		<span>Container</span>
		<span className='font-mono tabular-nums'>{px(result.minContainer)}</span>
		<span className='font-mono tabular-nums'>{px(result.maxContainer)}</span>

		<span>Gutter</span>
		<span className='font-mono tabular-nums'>{px(result.minGutter)}</span>
		<span className='font-mono tabular-nums'>{px(result.maxGutter)}</span>

		<span>Column</span>
		<span className='font-mono tabular-nums'>
			{px(result.minColumn)}
			{grid.roundMinColumn !== 'none' && (
				<span className='text-black-400'> → {px(result.minColumnRounded)}</span>
			)}
		</span>
		<span className='font-mono tabular-nums'>{px(result.maxColumn)}</span>
	</div>
)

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
