import { useMemo } from 'react'
import Field from './Field'
import LadderEditor from './LadderEditor'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
import SubHeading from './SubHeading'
import { buttonClass } from './buttonStyles'
import { pxToRem } from '../utils/typeScale'
import {
	SPACE_PRESETS,
	generateSpaceSizes,
	generateSpacePairs,
	computeGrid,
	px,
	type SpaceConfig,
	type GridConfig,
	type SpaceSize,
} from '../utils/spaceScale'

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
	const setSpaceField = <K extends keyof SpaceConfig>(
		key: K,
		value: SpaceConfig[K]
	) => onSpaceChange({ ...space, [key]: value })
	const setGridField = <K extends keyof GridConfig>(
		key: K,
		value: GridConfig[K]
	) => onGridChange({ ...grid, [key]: value })

	const sizes = useMemo(() => generateSpaceSizes(space), [space])
	const pairs = useMemo(() => generateSpacePairs(space), [space])
	const gridResult = useMemo(() => computeGrid(grid), [grid])

	// Largest size's max, to scale the preview swatches proportionally.
	const maxPreview = Math.max(1, ...sizes.map((s) => s.maxSize))
	// The size the unit is: `s` in the T-shirt ladder, `4` when numbered.
	const unitName = space.sizes.find((s) => s.multiplier === 1)?.name
	// The pair bar's tapered middle.
	const faded = `color-mix(in srgb, ${previewColor} 40%, transparent)`
	// Both grid diagrams share one scale: the wider container is the full
	// width, so mobile is drawn as much narrower as it really is.
	const diagramScale = Math.max(
		gridResult.minContainer,
		gridResult.maxContainer,
		1
	)

	return (
		<>
			<SplitLayout
				previewLabel='Space scale preview'
				controls={
					<>
						<div>
							<SectionHeading section='space' />
							<p className='text-step--1 max-w-prose'>
								Spacing that grows with the screen. Mobile and desktop
								become two modes in Figma.
							</p>
						</div>
						<Field
							id='space-min-base'
							label='Space unit · mobile'
							unit='px'
							min={1}
							value={space.minBase}
							hint={
								unitName ? (
									<>
										The <code>{unitName}</code> size at {space.minViewport}px.
										Every other size is a multiple of it.
									</>
								) : (
									`The 1× size at ${space.minViewport}px. Every size is a multiple of it.`
								)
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
				<div className='mb-m'>
					<LadderEditor
						id='space-sizes'
						label='Space sizes'
						noun='size'
						stops={space.sizes}
						onChange={(next) => setSpaceField('sizes', next)}
						presets={SPACE_PRESETS}
						multiplierHeader={`× ${unitName ?? 'unit'}`}
						valueHeaders={['Mobile', 'Desktop']}
						renderValues={(_, i) => (
							<SizeCells
								size={sizes[i]}
								maxPreview={maxPreview}
								color={previewColor}
							/>
						)}
					/>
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

			<div className='mt-l'>
				<SplitLayout
					previewLabel='Layout grid preview'
					controls={
						<>
							<SubHeading>Layout grid</SubHeading>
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
					<div className='space-y-m'>
						<ColumnDiagram
							screen='Mobile'
							container={gridResult.minContainer}
							gutter={gridResult.minGutter}
							column={gridResult.minColumn}
							roundedColumn={
								grid.roundMinColumn === 'none'
									? undefined
									: gridResult.minColumnRounded
							}
							columns={gridResult.columns}
							scaleTo={diagramScale}
							color={previewColor}
						/>
						<ColumnDiagram
							screen='Desktop'
							container={gridResult.maxContainer}
							gutter={gridResult.maxGutter}
							column={gridResult.maxColumn}
							columns={gridResult.columns}
							scaleTo={diagramScale}
							color={previewColor}
						/>
						<DiagramKey color={previewColor} />
					</div>
				</SplitLayout>
			</div>
		</>
	)
}

// The gutter's fill: a hatch of the preview color, so gutters read as space
// between the solid columns rather than as more columns.
const gutterFill = (color: string): string =>
	`repeating-linear-gradient(135deg, color-mix(in srgb, ${color} 45%, transparent) 0 2px, transparent 2px 6px)`

// One screen's grid, drawn to the shared scale: a hatched gutter at each
// edge and between columns, and solid columns as tall as a page section,
// so it reads as a layout and not as a row of chips.
const ColumnDiagram: React.FC<{
	screen: 'Mobile' | 'Desktop'
	container: number
	gutter: number
	column: number
	// The mobile column after rounding, when rounding is on.
	roundedColumn?: number
	columns: number
	scaleTo: number
	color: string
}> = ({
	screen,
	container,
	gutter,
	column,
	roundedColumn,
	columns,
	scaleTo,
	color,
}) => {
	const share = (n: number) => `${(n / Math.max(container, 1)) * 100}%`
	const gutterBox = (key: string) => (
		<span
			key={key}
			className='h-full shrink-0'
			style={{ width: share(gutter), backgroundImage: gutterFill(color) }}
		/>
	)
	return (
		<figure>
			<figcaption className='flex flex-wrap items-baseline justify-between gap-x-s mb-3xs text-step--2'>
				<span className='font-roboto-condensed font-bold uppercase tracking-tight'>
					{screen} · {px(container)}
				</span>
				<span className='font-mono tabular-nums text-black-400'>
					{columns} × {px(column)}
					{roundedColumn !== undefined && ` → ${px(roundedColumn)}`}
					{' · '}gutter {px(gutter)}
				</span>
			</figcaption>
			<div
				aria-hidden='true'
				className='flex h-32 rounded-xs border border-black-100 bg-cream-50 overflow-hidden'
				style={{ width: `${(container / scaleTo) * 100}%` }}
			>
				{gutterBox('edge-start')}
				{Array.from({ length: columns }, (_, i) => [
					<span
						key={`col-${i}`}
						className='h-full min-w-px'
						style={{ width: share(column), backgroundColor: color }}
					/>,
					gutterBox(`gutter-${i}`),
				])}
			</div>
		</figure>
	)
}

// What the two fills mean.
const DiagramKey: React.FC<{ color: string }> = ({ color }) => (
	<p className='flex flex-wrap gap-s text-step--2'>
		<span className='inline-flex items-center gap-3xs'>
			<span
				aria-hidden='true'
				className='w-3 h-3 rounded-xs'
				style={{ backgroundColor: color }}
			/>
			Column
		</span>
		<span className='inline-flex items-center gap-3xs'>
			<span
				aria-hidden='true'
				className='w-3 h-3 rounded-xs border border-black-100'
				style={{ backgroundImage: gutterFill(color) }}
			/>
			Gutter
		</span>
	</p>
)

// A size's mobile and desktop cells: the value, and a proportional swatch
// (capped so the biggest size doesn't overflow, and shrinking with its
// column on a phone).
const SizeCells: React.FC<{
	size: SpaceSize
	maxPreview: number
	color: string
}> = ({ size, maxPreview, color }) => {
	const cap = 120 // px ceiling for the largest swatch
	const scale = (n: number) => Math.min(n, (n / maxPreview) * cap)
	return (
		<>
			{[size.minSize, size.maxSize].map((n, i) => (
				<td key={i} className='py-3xs pr-2xs align-middle'>
					<div className='space-y-3xs'>
						<span className='block text-step--2 text-black-400 font-mono tabular-nums'>
							{px(n)}
							<span className='hidden sm:inline'> · {pxToRem(n)}</span>
						</span>
						<span
							className='block max-w-full aspect-square rounded-xs'
							style={{ width: `${scale(n)}px`, backgroundColor: color }}
						/>
					</div>
				</td>
			))}
		</>
	)
}

export default SpaceSection
