import { useMemo, useState } from 'react'
import Field from './Field'
import HexInput from './HexInput'
import LadderEditor from './LadderEditor'
import SectionHeading from './SectionHeading'
import SplitLayout from './SplitLayout'
import SubHeading from './SubHeading'
import { buttonClass } from './buttonStyles'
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

	// Each mode's palette swatches stay folded away until asked for — every
	// shade of every scale, twice, was most of this section's height.
	const [paletteOpen, setPaletteOpen] = useState<Record<string, boolean>>({})

	// One entry per color mode: its own tint, its own fixed preview surface.
	const shadowModes: {
		mode: 'light' | 'dark'
		label: string
		key: 'shadowColor' | 'shadowColorDark'
		panel: string
		card: string
		tokens: ElevationToken[]
	}[] = [
		{
			mode: 'light',
			label: 'Light',
			key: 'shadowColor',
			panel: 'bg-preview-light text-preview-light-ink',
			card: 'bg-preview-light-card',
			tokens: elevationLight,
		},
		{
			mode: 'dark',
			label: 'Dark',
			key: 'shadowColorDark',
			panel: 'bg-preview-dark text-preview-dark-ink',
			card: 'bg-preview-dark-card',
			tokens: elevationDark,
		},
	]

	const swatchButton = (
		m: { label: string; key: 'shadowColor' | 'shadowColorDark' },
		s: { label: string; hex: string }
	) => {
		const selected = config[m.key] === s.hex
		return (
			<button
				key={s.label}
				type='button'
				onClick={() => set(m.key, s.hex)}
				aria-pressed={selected}
				aria-label={`${m.label} shadow color ${s.label}, ${s.hex}`}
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
					{/* Each mode on its own: the tint it takes (any shade of the
					    live palette, or a typed hex) right over the fixed preview-*
					    surface it applies to, so both read correctly whichever
					    theme the site itself is in. Larger cards with room around
					    them: at 8–25% alpha a tint only shows across a wide
					    shadow. */}
					<div className='space-y-m'>
						{shadowModes.map((m) => (
							<div
								key={m.mode}
								role='group'
								aria-labelledby={`elevation-${m.mode}-label`}
								className='space-y-2xs'
							>
								<div className='flex flex-wrap items-center justify-between gap-2xs'>
									<h4
										id={`elevation-${m.mode}-label`}
										className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'
									>
										{m.label}
									</h4>
									<div className='flex flex-wrap items-center gap-2xs'>
										<label
											htmlFor={`shadow-color-${m.mode}`}
											className='text-step--2 font-roboto-condensed font-bold'
										>
											Shadow color
										</label>
										<input
											id={`shadow-color-${m.mode}`}
											type='color'
											value={config[m.key]}
											onChange={(e) => set(m.key, e.target.value.toUpperCase())}
											className='h-9 w-12 cursor-pointer rounded-sm border border-black-100 bg-cream-50'
										/>
										<HexInput
											id={`shadow-hex-${m.mode}`}
											label={`${m.label} shadow color hex`}
											value={config[m.key]}
											onChange={(hex) => set(m.key, hex)}
											className='h-9 w-24'
										/>
										<button
											type='button'
											aria-expanded={!!paletteOpen[m.mode]}
											aria-controls={`shadow-palette-${m.mode}`}
											onClick={() =>
												setPaletteOpen((o) => ({ ...o, [m.mode]: !o[m.mode] }))
											}
											className={buttonClass('secondary', 'md')}
										>
											Pick from palette
											<svg
												xmlns='http://www.w3.org/2000/svg'
												viewBox='0 0 320 512'
												aria-hidden='true'
												className={`w-2 h-2 fill-current transition-transform ${
													paletteOpen[m.mode] ? '-rotate-90' : 'rotate-90'
												}`}
											>
												<path d='M310.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L242.7 256 73.4 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z' />
											</svg>
										</button>
									</div>
								</div>
								{paletteOpen[m.mode] && (
									<div id={`shadow-palette-${m.mode}`} className='space-y-2xs'>
										{shadowRows.map((row) => (
											<div key={row.slug} className='space-y-3xs'>
												<span className='block text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'>
													{row.slug}
												</span>
												<div className='flex flex-wrap gap-3xs'>
													{row.swatches.map((s) => swatchButton(m, s))}
												</div>
											</div>
										))}
									</div>
								)}
								<div
									className={`p-m rounded-lg border border-black-100 ${m.panel}`}
								>
									<div className='flex flex-wrap gap-m'>
										{m.tokens.map((e, i) => (
											<div
												key={e.label}
												className={`w-24 h-24 rounded-md flex items-center justify-center text-step--2 font-bold ${m.card}`}
												style={{ boxShadow: elevationCss(e) }}
											>
												{i + 1}
											</div>
										))}
									</div>
								</div>
							</div>
						))}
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
