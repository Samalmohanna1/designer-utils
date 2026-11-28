import { useMemo, useState } from 'react'
import Field from './Field'
import HexInput from './HexInput'
import SectionHeading from './SectionHeading'
import SubHeading from './SubHeading'
import { buttonClass } from './buttonStyles'
import { colorUtils } from '../utils/colorUtils'
import {
	BORDER_LADDER,
	EASINGS,
	easingCss,
	elevationCss,
	generateBorders,
	generateElevation,
	generateRadii,
	type ElevationToken,
	type FoundationsConfig,
} from '../utils/foundations'

const sectionClass = 'mb-l'

// The foundations section: state lives in DesignSystemApp. `palette` is the
// live color-section palette (de-duped slugs), so the shadow color can be
// picked from any shade of any scale; `previewColor` is the first scale, so
// the radii and motion previews show the user's system, not the site's blue.
const FoundationsSection: React.FC<{
	config: FoundationsConfig
	onChange: (next: FoundationsConfig) => void
	palette: { slug: string; color: string }[]
	previewColor: string
}> = ({ config, onChange, palette, previewColor }) => {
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

	// Which easing demos are in their "played" position.
	const [played, setPlayed] = useState<Record<string, boolean>>({})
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
			<SectionHeading section='foundations'>Foundations</SectionHeading>
			<p className='text-step--1 mb-s max-w-prose'>
				Corner radii, border widths, elevation, and motion.
			</p>

			{/* Radii */}
			<SubHeading>Corner radii</SubHeading>
			<section className={sectionClass}>
				<div className='max-w-sm mb-s'>
					<Field
						id='radius-base'
						label='Base radius (md)'
						unit='px'
						min={0}
						value={config.radiusBase}
						hint='sm is ½×, lg 2×, xl 4×; full makes a pill.'
						onChange={(v) => set('radiusBase', v)}
					/>
				</div>
				<div className='flex flex-wrap gap-s items-end'>
					{radii.map((r) => (
						<div key={r.label} className='space-y-3xs text-center'>
							<span
								className='block w-20 h-20 border border-black-100'
								style={{
									borderRadius: `${r.px}px`,
									backgroundColor: previewColor,
								}}
							/>
							<span className='block text-step--2 font-roboto-condensed font-bold uppercase'>
								{r.label}
							</span>
							<span className='block text-step--2 text-black-300 font-mono tabular-nums'>
								{r.label === 'full' ? '9999px' : `${r.px}px`}
							</span>
						</div>
					))}
				</div>
			</section>

			{/* Borders */}
			<SubHeading>Border widths</SubHeading>
			<section className={sectionClass}>
				<div className='flex flex-wrap gap-s mb-s'>
					<div className='max-w-sm'>
						<Field
							id='border-base'
							label='Base width (s)'
							unit='px'
							min={0.5}
							step={0.5}
							value={config.borderBase}
							hint='m is 2×, l 4×, xl 6×, and so on.'
							onChange={(v) => set('borderBase', v)}
						/>
					</div>
					<div className='w-40'>
						<Field
							id='border-steps'
							label='How many sizes'
							min={1}
							max={BORDER_LADDER.length}
							step={1}
							value={config.borderSteps}
							onChange={(v) =>
								set(
									'borderSteps',
									Math.min(
										BORDER_LADDER.length,
										Math.max(1, Math.round(v))
									)
								)
							}
						/>
					</div>
				</div>
				<ul className='space-y-s'>
					{borders.map((b) => (
						<li key={b.label} className='space-y-3xs'>
							<div className='flex items-baseline justify-between text-step--2'>
								<span className='font-roboto-condensed font-bold uppercase tracking-tight'>
									{b.label}
								</span>
								<span className='text-black-300 font-mono tabular-nums'>
									{b.px}px
								</span>
							</div>
							<div
								className='w-full border-black-500'
								style={{
									borderTopWidth: `${b.px}px`,
									borderTopStyle: 'solid',
								}}
							/>
						</li>
					))}
				</ul>
			</section>

			{/* Elevation */}
			<SubHeading>Elevation</SubHeading>
			<p className='text-step--2 mb-s max-w-prose'>
				Five levels, with a shadow color for each theme. Dark-theme
				shadows are drawn stronger so they still read on dark surfaces.
			</p>
			<section className={sectionClass}>
				{/* Intensity scales both modes; the tint is per-mode below. */}
				<div className='max-w-sm mb-s'>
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
				</div>
				{/* Each mode picks its own tint from every shade of the live
				    palette, directly above the fixed preview-* surface it
				    applies to — so both read correctly whichever theme the
				    site itself is in. */}
				<div className='grid gap-s lg:grid-cols-2'>
					{shadowModes.map((m) => (
						<div
							key={m.mode}
							role='group'
							aria-labelledby={`elevation-${m.mode}-label`}
							className='space-y-s'
						>
							<div className='space-y-2xs'>
								<h4
									id={`elevation-${m.mode}-label`}
									className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'
								>
									{m.label}
								</h4>
								<div className='space-y-3xs'>
									<label
										htmlFor={`shadow-color-${m.mode}`}
										className='block text-step--2 font-roboto-condensed font-bold'
									>
										Shadow color
									</label>
									<div className='flex flex-wrap items-center gap-2xs'>
										<input
											id={`shadow-color-${m.mode}`}
											type='color'
											value={config[m.key]}
											onChange={(e) =>
												set(
													m.key,
													e.target.value.toUpperCase()
												)
											}
											className='h-9 w-16 cursor-pointer rounded-sm border border-black-100 bg-cream-50'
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
												setPaletteOpen((o) => ({
													...o,
													[m.mode]: !o[m.mode],
												}))
											}
											className={`h-9 ${buttonClass('secondary')}`}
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
									<div
										id={`shadow-palette-${m.mode}`}
										className='space-y-2xs'
									>
										{shadowRows.map((row) => (
											<div
												key={row.slug}
												className='flex flex-wrap items-center gap-2xs'
											>
												<span className='w-20 shrink-0 text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'>
													{row.slug}
												</span>
												<div className='flex flex-wrap gap-3xs'>
													{row.swatches.map((s) =>
														swatchButton(m, s)
													)}
												</div>
											</div>
										))}
									</div>
								)}
							</div>
							{/* Larger cards with room around them: at 8–25% alpha a
							    tint is only visible across a wide shadow. */}
							<div
								className={`p-m rounded-lg border border-black-100 ${m.panel}`}
							>
								<div className='flex flex-wrap gap-m'>
									{m.tokens.map((e, i) => (
										<div
											key={e.label}
											className={`w-24 h-24 rounded-md flex items-center justify-center text-step--2 font-bold ${m.card}`}
											style={{
												boxShadow: elevationCss(e),
											}}
										>
											{i + 1}
										</div>
									))}
								</div>
							</div>
						</div>
					))}
				</div>
			</section>

			{/* Motion */}
			<SubHeading>Motion</SubHeading>
			<section className={sectionClass}>
				<div className='flex flex-wrap gap-s mb-s'>
					{(
						[
							['dur-fast', 'Fast', 'durationFast'],
							['dur-base', 'Base', 'durationBase'],
							['dur-slow', 'Slow', 'durationSlow'],
						] as const
					).map(([id, label, key]) => (
						<div key={id} className='w-36'>
							<Field
								id={id}
								label={label}
								unit='ms'
								min={0}
								step={25}
								value={config[key]}
								onChange={(v) => set(key, v)}
							/>
						</div>
					))}
				</div>
				<div className='grid gap-s md:grid-cols-3'>
					{EASINGS.map((e) => (
						<div
							key={e.label}
							className='p-xs rounded-lg border border-black-50 space-y-2xs'
						>
							<div className='flex items-baseline justify-between gap-2xs'>
								<span className='text-step--2 font-roboto-condensed font-bold uppercase tracking-tight'>
									{e.label}
								</span>
								<button
									type='button'
									onClick={() =>
										setPlayed((p) => ({
											...p,
											[e.label]: !p[e.label],
										}))
									}
									className={buttonClass('secondary')}
								>
									Play
								</button>
							</div>
							<div className='relative h-6 rounded-full bg-cream-200 border border-black-50'>
								<span
									className='absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full'
									style={{
										backgroundColor: previewColor,
										left: played[e.label]
											? 'calc(100% - 20px)'
											: '4px',
										transition: `left ${config.durationBase}ms ${easingCss(e.bezier)}`,
									}}
								/>
							</div>
							<p className='text-step--2 text-black-300 font-mono whitespace-nowrap overflow-hidden text-ellipsis'>
								{easingCss(e.bezier)}
							</p>
						</div>
					))}
				</div>
			</section>
		</>
	)
}

export default FoundationsSection
