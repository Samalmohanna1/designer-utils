import { useMemo, useState } from 'react'
import Field from './Field'
import ColorPick from './ColorPick'
import LadderEditor from './LadderEditor'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
import SubHeading from './SubHeading'
import { PREVIEW_SHAPE } from './previewStyles'
import { colorUtils } from '../utils/colorUtils'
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
	type ElevationToken,
	type FoundationsConfig,
} from '../utils/foundations'

// Each sub-section after the first sits a rule's worth of space below.
const PART_CLASS = 'mt-l'

const CELL = 'py-3xs pr-2xs align-middle'
const READOUT = 'text-step--2 text-black-400 font-mono tabular-nums'

// The colors the elevation preview takes per mode, and where each lives in
// the config.
const ELEVATION_COLORS = ['background', 'text', 'shadow'] as const
type ElevationColor = (typeof ELEVATION_COLORS)[number]
type ElevationColorKey =
	| 'elevationBackground'
	| 'elevationBackgroundDark'
	| 'elevationText'
	| 'elevationTextDark'
	| 'shadowColor'
	| 'shadowColorDark'
const COLOR_KEYS: Record<'light' | 'dark', Record<ElevationColor, ElevationColorKey>> = {
	light: {
		background: 'elevationBackground',
		text: 'elevationText',
		shadow: 'shadowColor',
	},
	dark: {
		background: 'elevationBackgroundDark',
		text: 'elevationTextDark',
		shadow: 'shadowColorDark',
	},
}
const COLOR_LABELS: Record<ElevationColor, string> = {
	background: 'Background',
	text: 'Text',
	shadow: 'Shadow',
}
// "Light shadow color": what a control or swatch sets, for screen readers.
const colorName = (mode: 'light' | 'dark', color: ElevationColor): string =>
	`${mode === 'light' ? 'Light' : 'Dark'} ${
		color === 'background' ? 'background' : `${color} color`
	}`

// The foundations section: state lives in DesignSystemApp. `palette` is the
// live color-section palette (de-duped slugs), so the shadow color can be
// picked from any shade of any scale.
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

	// Every shade of every live scale, one swatch row per scale.
	const shadowRows = useMemo(
		() =>
			palette.map(({ slug, color }) => ({
				slug,
				swatches: colorUtils.generateShades(color).map((hex, i) => ({
					label: `${slug}-${colorUtils.shadeNumbers[i]}`,
					hex,
				})),
			})),
		[palette]
	)

	// Which of a mode's colors has its palette open (one at a time): every
	// shade of every scale, for three colors in two modes, would be most of
	// this section's height.
	const [picking, setPicking] = useState<
		Partial<Record<'light' | 'dark', ElevationColor>>
	>({})

	// One entry per color mode: its colors, and its levels.
	const elevationModes: {
		mode: 'light' | 'dark'
		label: string
		tokens: ElevationToken[]
	}[] = [
		{ mode: 'light', label: 'Light', tokens: elevationLight },
		{ mode: 'dark', label: 'Dark', tokens: elevationDark },
	]

	const swatchButton = (
		mode: 'light' | 'dark',
		color: ElevationColor,
		s: { label: string; hex: string }
	) => {
		const key = COLOR_KEYS[mode][color]
		const selected = config[key] === s.hex
		return (
			<button
				key={s.label}
				type='button'
				onClick={() => set(key, s.hex)}
				aria-pressed={selected}
				aria-label={`${colorName(mode, color)} ${s.label}, ${s.hex}`}
				title={`${s.label} · ${s.hex}`}
				className={`w-6 h-6 rounded-sm border transition-transform hover:scale-110 focus:outline-hidden focus:ring-2 focus:ring-blue-600 ${
					selected
						? 'border-black-500 ring-2 ring-black-500 scale-110'
						: 'border-black-100'
				}`}
				style={{ backgroundColor: s.hex }}
			/>
		)
	}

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
					{/* Each mode on its own: the colors it takes (any shade of the
					    live palette, or a typed hex) right over the panel they
					    paint — its background and text are the user's own, so a
					    tint is judged against what it will really sit on. The
					    cards are the background too, lifted by the shadow alone.
					    Larger cards with room around them: at 8–25% alpha a tint
					    only shows across a wide shadow. */}
					<div className='space-y-m'>
						{elevationModes.map((m) => {
							const open = picking[m.mode]
							const paletteId = `elevation-${m.mode}-palette`
							const background = config[COLOR_KEYS[m.mode].background]
							return (
								<div
									key={m.mode}
									role='group'
									aria-labelledby={`elevation-${m.mode}-label`}
									className='space-y-2xs'
								>
									<h4
										id={`elevation-${m.mode}-label`}
										className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'
									>
										{m.label}
									</h4>
									<div className='flex flex-wrap items-end gap-x-s gap-y-2xs'>
										{ELEVATION_COLORS.map((c) => (
											<ColorPick
												key={c}
												id={`elevation-${m.mode}-${c}`}
												label={COLOR_LABELS[c]}
												name={colorName(m.mode, c)}
												value={config[COLOR_KEYS[m.mode][c]]}
												open={open === c}
												paletteId={paletteId}
												onToggle={() =>
													setPicking((p) => ({
														...p,
														[m.mode]: p[m.mode] === c ? undefined : c,
													}))
												}
												onChange={(hex) => set(COLOR_KEYS[m.mode][c], hex)}
											/>
										))}
									</div>
									{open && (
										<div
											id={paletteId}
											role='group'
											aria-label={`${colorName(m.mode, open)} from palette`}
											className='space-y-2xs'
										>
											{shadowRows.map((row) => (
												<div key={row.slug} className='space-y-3xs'>
													<span className='block text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'>
														{row.slug}
													</span>
													<div className='flex flex-wrap gap-3xs'>
														{row.swatches.map((s) => swatchButton(m.mode, open, s))}
													</div>
												</div>
											))}
										</div>
									)}
									<div
										className='p-m rounded-lg border border-black-100'
										style={{
											backgroundColor: background,
											color: config[COLOR_KEYS[m.mode].text],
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
