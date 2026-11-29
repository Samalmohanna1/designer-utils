import { useMemo } from 'react'
import Field from './Field'
import ColorPick from './ColorPick'
import LadderEditor from './LadderEditor'
import PalettePicker from './PalettePicker'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
import SubHeading from './SubHeading'
import { PREVIEW_SHAPE } from './previewStyles'
import { baseFloorProblem, stopFloorProblem } from '../utils/ladder'
import {
	BORDER_FLOOR,
	BORDER_PRESETS,
	RADIUS_ENDS,
	RADIUS_FLOOR,
	RADIUS_PRESETS,
	elevationCss,
	generateBorders,
	generateElevation,
	generateRadii,
	shadeHex,
	surfaceShades,
	type ElevationToken,
	type FoundationsConfig,
} from '../utils/foundations'

// Each sub-section after the first sits a rule's worth of space below.
const PART_CLASS = 'mt-l'

const CELL = 'py-3xs pr-2xs align-middle'
const READOUT = 'text-step--2 text-black-400 font-mono tabular-nums'

// The elevation preview's surface: palette shades, one each for both modes
// (dark mode shows its mirror, as the CSS does).
const SURFACE_COLORS = [
	{ key: 'elevationBackground', id: 'elevation-background', label: 'Background' },
	{ key: 'elevationText', id: 'elevation-text', label: 'Text' },
] as const

// The foundations section: state lives in DesignSystemApp. `palette` is the
// live color-section palette (de-duped slugs), so the elevation preview's
// colors can be picked from any shade of any scale.
const FoundationsSection: React.FC<{
	config: FoundationsConfig
	onChange: (next: FoundationsConfig) => void
	palette: { slug: string; color: string }[]
}> = ({ config, onChange, palette }) => {
	const set = <K extends keyof FoundationsConfig>(
		key: K,
		value: FoundationsConfig[K]
	) => onChange({ ...config, [key]: value })

	const radii = useMemo(() => generateRadii(config), [config])
	const borders = useMemo(() => generateBorders(config), [config])
	const elevationLight = useMemo(
		() => generateElevation(config, 'light'),
		[config]
	)
	const elevationDark = useMemo(
		() => generateElevation(config, 'dark'),
		[config]
	)

	const surface = useMemo(
		() => surfaceShades(config, palette),
		[config, palette]
	)
	const surfaceHex = (key: keyof typeof surface, mode: 'light' | 'dark') =>
		shadeHex(surface[key], palette, mode)

	// One entry per color mode: its levels.
	const elevationModes: {
		mode: 'light' | 'dark'
		label: string
		tokens: ElevationToken[]
	}[] = [
		{ mode: 'light', label: 'Light', tokens: elevationLight },
		{ mode: 'dark', label: 'Dark', tokens: elevationDark },
	]

	return (
		<>
			<Part
				title='Corner radii'
				on={config.radiiOn}
				onToggle={(on) => set('radiiOn', on)}
				previewLabel='Corner radii preview'
				lead={
					<div>
						<SectionHeading section='foundations' />
						<p className='text-step--1 max-w-prose'>
							Corner radii, border widths, and elevation. Each is
							optional: leave out what your system doesn't use.
						</p>
					</div>
				}
				controls={
					<>
						<Field
							id='radius-base'
							label='Base radius'
							unit='px'
							min={0}
							value={config.radiusBase}
							hint='Every radius is a multiple of it.'
							check={(v) => baseFloorProblem(config.radii, v, RADIUS_FLOOR)}
							onChange={(v) => set('radiusBase', v)}
						/>
					</>
				}
			>
				<LadderEditor
					id='radii'
					label='Corner radii'
					noun='radius'
					stops={config.radii}
					onChange={(next) => set('radii', next)}
					presets={RADIUS_PRESETS}
					reserved={RADIUS_ENDS}
					stopCheck={(m) => stopFloorProblem(m, config.radiusBase, RADIUS_FLOOR)}
					multiplierHeader='× base'
					valueHeaders={['Radius']}
					renderValues={(_, i) => (
						<RadiusCell px={radii[i + 1].px} />
					)}
					fixedStart={{
						name: 'none',
						note: '0',
						cells: <RadiusCell px={0} />,
					}}
					fixedEnd={{
						name: 'full',
						note: 'pill',
						cells: <RadiusCell px={9999} />,
					}}
				/>
			</Part>

			<div className={PART_CLASS}>
				<Part
					title='Border widths'
					on={config.bordersOn}
					onToggle={(on) => set('bordersOn', on)}
					previewLabel='Border widths preview'
					controls={
						<>
							<Field
								id='border-base'
								label='Base width'
								unit='px'
								min={0.5}
								step={0.5}
								value={config.borderBase}
								hint='Every width is a multiple of it.'
								check={(v) => baseFloorProblem(config.borders, v, BORDER_FLOOR)}
								onChange={(v) => set('borderBase', v)}
							/>
						</>
					}
				>
					<LadderEditor
						id='borders'
						label='Border widths'
						noun='width'
						stops={config.borders}
						onChange={(next) => set('borders', next)}
						presets={BORDER_PRESETS}
						stopCheck={(m) => stopFloorProblem(m, config.borderBase, BORDER_FLOOR)}
						multiplierHeader='× base'
						valueHeaders={['Width']}
						renderValues={(_, i) => (
							<td className={CELL}>
								<div className='flex items-center gap-s'>
									<span className={`${READOUT} w-12 shrink-0`}>
										{borders[i].px}px
									</span>
									<span
										className='grow border-black-500'
										style={{
											borderTopWidth: `${borders[i].px}px`,
											borderTopStyle: 'solid',
										}}
									/>
								</div>
							</td>
						)}
					/>
				</Part>
			</div>

			<div className={PART_CLASS}>
				<Part
					title='Elevation'
					on={config.elevationOn}
					onToggle={(on) => set('elevationOn', on)}
					previewLabel='Elevation preview'
					controls={
						<>
							<p className='text-step--2 max-w-prose'>
								Five levels, with a shadow color for each theme. Dark
								shadows are drawn stronger to read on dark surfaces.
							</p>
							{/* Intensity scales both modes; the tint is per mode. */}
							<Field
								id='shadow-intensity'
								label='Intensity'
								min={0.5}
								max={2}
								step={0.25}
								value={config.shadowIntensity}
								hint='Shadow strength, from 0.5× to 2×.'
								onChange={(v) =>
									set('shadowIntensity', Math.min(2, Math.max(0.5, v)))
								}
							/>
						</>
					}
				>
					{/* The surface first — a background and a text color from the
					    palette, which the user's CSS uses in both modes (dark mode
					    shows each shade's mirror) — then each mode: its shadow
					    tint right over the panel it shows on. Each color opens
					    its palette floating over the preview, so nothing moves.
					    The cards are the background too, lifted by the shadow
					    alone. Larger cards with room around them: at 8–25% alpha
					    a tint only shows across a wide shadow. */}
					<div className='space-y-m'>
						<div className='space-y-2xs'>
							<div className='flex flex-wrap items-end gap-x-s gap-y-2xs'>
								{SURFACE_COLORS.map(({ key, id, label }) => {
									const ref = surface[key]
									return (
										<PalettePicker
											key={key}
											id={id}
											label={label}
											name={label}
											palette={palette}
											current={{
												name: `${palette[ref.scale].slug}-${ref.shade}`,
												hex: surfaceHex(key, 'light'),
											}}
											isSelected={(sw) =>
												sw.scale === ref.scale && sw.shade === ref.shade
											}
											onPick={(sw) => set(key, { scale: sw.scale, shade: sw.shade })}
										/>
									)
								})}
							</div>
							<p className='text-step--2 text-black-400 max-w-prose'>
								From your palette, starting on its most neutral color. Dark
								mode shows each shade's mirror, as your CSS does.
							</p>
						</div>
						{elevationModes.map((m) => {
							const shadowKey = m.mode === 'light' ? 'shadowColor' : 'shadowColorDark'
							const background = surfaceHex('elevationBackground', m.mode)
							return (
								<div
									key={m.mode}
									role='group'
									aria-labelledby={`elevation-${m.mode}-label`}
									className='space-y-2xs'
								>
									<div className='flex items-end justify-between gap-2xs'>
										<h4
											id={`elevation-${m.mode}-label`}
											className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'
										>
											{m.label}
										</h4>
										<ColorPick
											id={`elevation-${m.mode}-shadow`}
											label='Shadow'
											name={`${m.label} shadow color`}
											palette={palette}
											value={config[shadowKey]}
											align='end'
											onChange={(hex) => set(shadowKey, hex)}
										/>
									</div>
									<div
										className='p-m rounded-lg border border-black-100'
										style={{
											backgroundColor: background,
											color: surfaceHex('elevationText', m.mode),
										}}
									>
										<div className='flex flex-wrap gap-m'>
											{m.tokens.map((e, i) => (
												<div
													key={e.label}
													className='w-24 h-24 rounded-md flex items-center justify-center text-step--2 font-bold'
													style={{
														backgroundColor: background,
														boxShadow: elevationCss(e),
													}}
												>
													{i + 1}
												</div>
											))}
										</div>
									</div>
								</div>
							)
						})}
					</div>
				</Part>
			</div>
		</>
	)
}

// One part of the section, and whether it's in the system. On, it's its
// controls beside its preview; off, only its heading and the switch, since
// there's nothing to set or show, and it's left out of every export.
const Part: React.FC<{
	title: string
	on: boolean
	onToggle: (on: boolean) => void
	// What heads the part's rail before its own heading: the section's
	// heading and intro, on the first part.
	lead?: React.ReactNode
	controls: React.ReactNode
	previewLabel: string
	children: React.ReactNode
}> = ({ title, on, onToggle, lead, controls, previewLabel, children }) => {
	const head = (
		<>
			{lead}
			<div className='flex flex-wrap items-baseline justify-between gap-2xs'>
				<SubHeading>{title}</SubHeading>
				<label className='flex items-center gap-2xs text-step--2 font-roboto-condensed font-bold'>
					<input
						type='checkbox'
						checked={on}
						onChange={(e) => onToggle(e.target.checked)}
						className='w-4 h-4 accent-black-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600'
					/>
					Include<span className='sr-only'> {title.toLowerCase()}</span>
				</label>
			</div>
		</>
	)
	return on ? (
		<SplitLayout
			previewLabel={previewLabel}
			controls={
				<>
					{head}
					{controls}
				</>
			}
		>
			{children}
		</SplitLayout>
	) : (
		<div className='space-y-s lg:max-w-[20rem]'>
			{head}
			<p className='text-step--2 text-black-400'>
				Left out of the CSS, the Figma files, and the style guide.
			</p>
		</div>
	)
}

// A radius cell: the shape, at a button-like proportion so the large radii
// read as the pill they become, and its value.
const RadiusCell: React.FC<{ px: number }> = ({ px }) => (
	<td className={CELL}>
		<div className='flex flex-wrap items-center gap-x-s gap-y-3xs'>
			<span
				className={`block w-20 h-10 shrink-0 ${PREVIEW_SHAPE}`}
				style={{ borderRadius: `${px}px` }}
			/>
			<span className={READOUT}>{px}px</span>
		</div>
	</td>
)

export default FoundationsSection
