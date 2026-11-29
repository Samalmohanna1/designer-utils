import { useMemo, useState } from 'react'
import Field from './Field'
import FieldNote from './FieldNote'
import LadderEditor from './LadderEditor'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
import SubHeading from './SubHeading'
import { buttonClass, inputClass } from './buttonStyles'
import { CLOSE_PATH } from './icons'
import { pxToRem } from '../utils/typeScale'
import type { Ladder } from '../utils/ladder'
import {
	MAX_CUSTOM_PAIRS,
	SPACE_PRESETS,
	generateSpaceSizes,
	generateSpacePairs,
	computeGrid,
	containerProblem,
	gridRoomProblem,
	pairLabel,
	pairSpecs,
	pairsAfterLadderChange,
	px,
	type PairSpec,
	type SpaceConfig,
	type GridConfig,
	type SpacePair,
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
	const roomProblem = gridRoomProblem(grid)

	// Largest size's max, to scale the preview swatches proportionally.
	const maxPreview = Math.max(1, ...sizes.map((s) => s.maxSize))
	// The size the unit is: `s` in the T-shirt ladder, `4` when numbered.
	const unitName = space.sizes.find((s) => s.multiplier === 1)?.name

	// A changed ladder carries the custom pairs with it: renamed sizes keep
	// their pairs, removed ones take theirs.
	const setSizes = (next: Ladder) =>
		onSpaceChange({
			...space,
			sizes: next,
			customPairs: pairsAfterLadderChange(space.sizes, next, space.customPairs),
		})
	// A pair's variable is --space-from-to, so a size can't take a name a
	// pair would have after the rename, and a pair can't take a size's.
	const sizeNameCheck = (name: string, index: number): string | null => {
		const sizes = space.sizes.map((s, i) => (i === index ? { ...s, name } : s))
		const after = {
			...space,
			sizes,
			customPairs: pairsAfterLadderChange(space.sizes, sizes, space.customPairs),
		}
		return pairSpecs(after).some((p) => pairLabel(p) === name)
			? `${name} is a pair's name`
			: null
	}
	const pairProblem = (pair: PairSpec): string | null => {
		const label = pairLabel(pair)
		if (pairSpecs(space).some((p) => pairLabel(p) === label)) {
			return `${pair.from} → ${pair.to} is already a pair`
		}
		if (space.sizes.some((s) => s.name === label)) {
			return `A size is already called ${label}`
		}
		if (space.customPairs.length >= MAX_CUSTOM_PAIRS) {
			return `Up to ${MAX_CUSTOM_PAIRS} pairs of your own`
		}
		return null
	}
	const removePair = (pair: SpacePair) =>
		setSpaceField(
			'customPairs',
			space.customPairs.filter((p) => pairLabel(p) !== pair.label)
		)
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
						onChange={setSizes}
						presets={SPACE_PRESETS}
						nameCheck={sizeNameCheck}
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
				<p className='text-step--2 mb-2xs max-w-prose'>
					Each pair grows from one size on mobile to a larger one on
					desktop — for spacing that should open up more than the scale
					alone, like section padding.
				</p>
				<label className='flex items-center gap-2xs mb-s text-step--2 font-roboto-condensed'>
					<input
						type='checkbox'
						checked={space.oneUpPairs}
						onChange={(e) => setSpaceField('oneUpPairs', e.target.checked)}
						className='w-4 h-4 accent-black-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600'
					/>
					Pair each size with the next one up
				</label>
				{pairs.length > 0 ? (
					<ul className='space-y-xs mb-s'>
						{pairs.map((p) => (
							<PairRow
								key={p.label}
								pair={p}
								color={previewColor}
								onRemove={p.custom ? () => removePair(p) : undefined}
							/>
						))}
					</ul>
				) : (
					<p className='text-step--2 text-black-400 mb-s'>
						No pairs yet. Pair each size with the next one up, or add
						your own.
					</p>
				)}
				<PairAdder
					sizes={space.sizes}
					problem={pairProblem}
					onAdd={(pair) =>
						setSpaceField('customPairs', [...space.customPairs, pair])
					}
				/>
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
								hint={
									grid.containerMax > grid.maxViewport
										? `Wider than the desktop screen, so there it fills the ${grid.maxViewport}px.`
										: 'The container stops growing here.'
								}
								check={(v) => containerProblem(grid, v)}
								onChange={(v) => setGridField('containerMax', v)}
							/>
							<div className='grid grid-cols-2 gap-2xs'>
								<Field
									id='grid-min-gutter'
									label='Gutter · mobile'
									unit='px'
									min={0}
									value={grid.minGutter}
									check={(v) => gridRoomProblem({ ...grid, minGutter: v })}
									onChange={(v) => setGridField('minGutter', v)}
								/>
								<Field
									id='grid-max-gutter'
									label='Gutter · desktop'
									unit='px'
									min={0}
									value={grid.maxGutter}
									check={(v) => gridRoomProblem({ ...grid, maxGutter: v })}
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
									check={(v) =>
										gridRoomProblem({ ...grid, columns: Math.round(v) })
									}
									onChange={(v) =>
										setGridField('columns', Math.max(1, Math.round(v)))
									}
								/>
							</div>
							{/* The fields refuse a grid with no room for its columns,
							    but the screen widths, or an old link, can still
							    leave one. */}
							{roomProblem && (
								<FieldNote id='grid-problem'>
									{roomProblem}. Narrow the gutters, or use fewer columns.
								</FieldNote>
							)}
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
	// A grid with no room (see gridRoomProblem) draws empty columns rather
	// than negative widths.
	const share = (n: number) => `${(Math.max(0, n) / Math.max(container, 1)) * 100}%`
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

// One pair: its two sizes and values, a remove button if it's one of the
// user's own, and a bar from the mobile size to the desktop one (end
// blocks capped so the bar can't overflow on narrow screens or large bases).
const PairRow: React.FC<{
	pair: SpacePair
	color: string
	onRemove?: () => void
}> = ({ pair, color, onRemove }) => (
	<li className='space-y-3xs'>
		<div className='flex min-h-8 items-center justify-between gap-2xs text-step--2'>
			<span className='font-roboto-condensed font-bold uppercase tracking-tight'>
				{pair.from} → {pair.to}
			</span>
			<span className='flex items-center gap-2xs'>
				<span className='text-black-400 font-mono tabular-nums'>
					{px(pair.minSize)} → {px(pair.maxSize)}
				</span>
				{onRemove && (
					<button
						type='button'
						onClick={onRemove}
						aria-label={`Remove pair ${pair.from} → ${pair.to}`}
						title='Remove this pair'
						className={buttonClass('ghost', 'icon')}
					>
						<svg
							xmlns='http://www.w3.org/2000/svg'
							viewBox='0 0 384 512'
							aria-hidden='true'
							className='w-3 h-3 fill-current'
						>
							<path d={CLOSE_PATH} />
						</svg>
					</button>
				)}
			</span>
		</div>
		<div className='flex items-center overflow-hidden'>
			<span
				className='h-6 rounded-xs shrink-0'
				style={{
					width: `${Math.min(pair.minSize, 96)}px`,
					backgroundColor: color,
				}}
			/>
			<span
				className='h-3 grow min-w-[12px]'
				style={{
					backgroundColor: `color-mix(in srgb, ${color} 40%, transparent)`,
				}}
			/>
			<span
				className='h-6 rounded-xs shrink-0'
				style={{
					width: `${Math.min(pair.maxSize, 96)}px`,
					backgroundColor: color,
				}}
			/>
		</div>
	</li>
)

const PICKER_LABEL = 'block text-step--2 font-roboto-condensed font-bold'

// Add a pair of your own: From any size, To any size above it in the
// ladder. The picks stay on sizes that exist as the ladder changes, and the
// button says why when the pair can't be added.
const PairAdder: React.FC<{
	sizes: Ladder
	problem: (pair: PairSpec) => string | null
	onAdd: (pair: PairSpec) => void
}> = ({ sizes, problem, onAdd }) => {
	const names = sizes.map((s) => s.name)
	const [from, setFrom] = useState(names[0] ?? '')
	const [to, setTo] = useState('')
	const fromName = names.includes(from) ? from : names[0]
	const above = names.slice(names.indexOf(fromName) + 1)
	// Two up by default: one up is usually a one-up pair already.
	const toName = above.includes(to) ? to : above[Math.min(1, above.length - 1)]
	const pair = fromName && toName ? { from: fromName, to: toName } : null
	const why = pair ? problem(pair) : 'The largest size has nothing above it'
	return (
		<div className='space-y-3xs'>
			<div className='flex flex-wrap items-end gap-2xs'>
				<div className='space-y-3xs'>
					<label htmlFor='pair-from' className={PICKER_LABEL}>
						From
					</label>
					<select
						id='pair-from'
						value={fromName}
						onChange={(e) => setFrom(e.target.value)}
						className={`${inputClass('sm')} font-mono`}
					>
						{names.map((n) => (
							<option key={n}>{n}</option>
						))}
					</select>
				</div>
				<div className='space-y-3xs'>
					<label htmlFor='pair-to' className={PICKER_LABEL}>
						To
					</label>
					<select
						id='pair-to'
						value={toName ?? ''}
						disabled={above.length === 0}
						onChange={(e) => setTo(e.target.value)}
						className={`${inputClass('sm')} font-mono`}
					>
						{above.map((n) => (
							<option key={n}>{n}</option>
						))}
					</select>
				</div>
				<button
					type='button'
					disabled={!!why}
					aria-describedby={why ? 'pair-why' : undefined}
					onClick={() => pair && onAdd(pair)}
					className={buttonClass('secondary')}
				>
					Add pair
				</button>
			</div>
			{why && (
				<p id='pair-why' className='text-step--2 text-black-400'>
					{why}
				</p>
			)}
		</div>
	)
}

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
