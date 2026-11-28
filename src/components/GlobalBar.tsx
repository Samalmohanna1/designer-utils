import { useEffect, useState } from 'react'
import Field from './Field'
import { buttonClass, INPUT_CLASS } from './buttonStyles'
import { type ColorValueFormat } from '../utils/colorUtils'
import { useCopied } from '../hooks/useCopied'

export type SaveState = 'idle' | 'saved' | 'failed'

// The popover ids, so a control elsewhere on the page (the export prefix
// line, the screen-widths line) can open Settings with `popoverTarget`.
export const SETTINGS_PANEL_ID = 'settings-panel'
const VISION_PANEL_ID = 'vision-panel'

type CvdMode = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'

const CVD_MODES: { value: CvdMode; label: string; hint: string }[] = [
	{ value: 'protanopia', label: 'Protanopia', hint: 'red-weak' },
	{ value: 'deuteranopia', label: 'Deuteranopia', hint: 'green-weak' },
	{ value: 'tritanopia', label: 'Tritanopia', hint: 'blue-weak' },
	{ value: 'achromatopsia', label: 'Achromatopsia', hint: 'no color' },
]

// Undo shortcuts stay with the field while you're typing in one, so the
// browser's own text undo still works there.
const TEXT_ENTRY_TYPES = new Set(['text', 'number', 'search', 'url', 'email', 'tel', 'password'])
const isTextEntry = (el: EventTarget | null): boolean =>
	el instanceof HTMLElement &&
	(el.isContentEditable ||
		el instanceof HTMLTextAreaElement ||
		(el instanceof HTMLInputElement && TEXT_ENTRY_TYPES.has(el.type)))

// Export-safe form of whatever the user types into the prefix field.
const sanitizePrefix = (raw: string): string =>
	raw
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/^-+|-+$/g, '')

const Icon: React.FC<{ viewBox: string; path: string; className?: string }> = ({
	viewBox,
	path,
	className = '',
}) => (
	<svg
		xmlns='http://www.w3.org/2000/svg'
		viewBox={viewBox}
		aria-hidden='true'
		className={`w-4 h-4 fill-current shrink-0 ${className}`}
	>
		<path d={path} />
	</svg>
)

const UNDO_PATH =
	'M125.7 160H176c17.7 0 32 14.3 32 32s-14.3 32-32 32H48c-17.7 0-32-14.3-32-32V64c0-17.7 14.3-32 32-32s32 14.3 32 32v51.2l17.6-17.6c87.5-87.5 229.3-87.5 316.8 0s87.5 229.3 0 316.8-229.3 87.5-316.8 0c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0c62.5 62.5 163.8 62.5 226.3 0s62.5-163.8 0-226.3-163.8-62.5-226.3 0L125.7 160z'
const CHECK_PATH =
	'M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z'
const EYE_PATH =
	'M288 32c-80.8 0-145.5 36.8-192.6 80.6C48.6 156 17.3 208 2.5 243.7c-3.3 7.9-3.3 16.7 0 24.6C17.3 304 48.6 356 95.4 399.4 142.5 443.2 207.2 480 288 480s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1 3.3-7.9 3.3-16.7 0-24.6-14.9-35.7-46.2-87.7-93-131.1C433.5 68.8 368.8 32 288 32zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64-7.1 0-13.9-1.2-20.3-3.3-5.5-1.8-11.9 1.6-11.7 7.4.3 6.9 1.3 13.8 3.2 20.7 13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-11.1-41.5-47.8-69.4-88.6-71.1-5.8-.2-9.2 6.1-7.4 11.7 2.1 6.4 3.3 13.2 3.3 20.3z'
const GEAR_PATH =
	'M495.9 166.6c3.2 8.7.5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6.3-24.5-6.8-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6 4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2 5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8 8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z'
const LINK_PATH =
	'M579.8 267.7c56.5-56.5 56.5-148 0-204.5-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6 31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C206.5 251.2 213 330 263 380c56.5 56.5 148 56.5 204.5 0l112.3-112.3zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5 50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372 74 321 105.5 289.5l112.2-112.3c31.5-31.5 82.5-31.5 114 0 27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C433.5 260.8 427 182 377 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z'
const CLOSE_PATH =
	'M342.6 150.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 210.7 86.6 105.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L146.7 256 41.4 361.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 301.3l105.4 105.3c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.3 256l105.3-105.4z'

// Labels show from sm up; below that the bar is icons, and the label is
// still the button's accessible name.
const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<span className='sr-only sm:not-sr-only'>{children}</span>
)

// Settings and Vision open as native popovers above the bar: top layer,
// Esc and click-outside to close, no positioning library. They sit on the
// page's own surface tokens, not the bar's, because Settings carries the
// page's form fields. (No display utility on the popover itself — it would
// override the hidden state.)
const PANEL_CLASS =
	'fixed inset-auto bottom-18 left-s right-s sm:left-auto sm:w-md m-0 p-s rounded-lg border border-black-100 bg-cream-50 text-black-400 shadow-lg'

interface GlobalBarProps {
	canUndo: boolean
	canRedo: boolean
	onUndo: () => void
	onRedo: () => void
	saveState: SaveState
	// A short-lived message ("Removed blue", "Undone") in place of the
	// saved state.
	notice: string | null
	minViewport: number
	maxViewport: number
	onViewportChange: (key: 'minViewport' | 'maxViewport', value: number) => void
	onPrefixChange: (sanitized: string) => void
	colorFormat: ColorValueFormat
	onColorFormatChange: (format: ColorValueFormat) => void
}

// Settings groups: a small label over each.
const GroupLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<h3 className='text-step--2 uppercase tracking-wide'>{children}</h3>
)

// The strip along the bottom of the page: history, save state, and the
// page-wide tools (vision simulation, settings, share). Navigation is the
// top nav's job, so nothing here jumps to a section. Rendered by
// DesignSystemApp through a portal into a host outside <main>, so the vision
// filter on main never applies to it.
const GlobalBar: React.FC<GlobalBarProps> = ({
	canUndo,
	canRedo,
	onUndo,
	onRedo,
	saveState,
	notice,
	minViewport,
	maxViewport,
	onViewportChange,
	onPrefixChange,
	colorFormat,
	onColorFormatChange,
}) => {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (!(e.ctrlKey || e.metaKey) || e.altKey || isTextEntry(e.target)) return
			const key = e.key.toLowerCase()
			if (key === 'z' && !e.shiftKey) {
				e.preventDefault()
				onUndo()
			} else if ((key === 'z' && e.shiftKey) || key === 'y') {
				e.preventDefault()
				onRedo()
			}
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [onUndo, onRedo])

	// The simulation is a class on <body>; the CSS in Layout.astro applies the
	// matching SVG filter to main + footer.
	const [cvd, setCvd] = useState<CvdMode | null>(null)
	useEffect(() => {
		const classes = CVD_MODES.map((m) => `cvd-${m.value}`)
		document.body.classList.remove(...classes)
		if (cvd) document.body.classList.add(`cvd-${cvd}`)
		return () => document.body.classList.remove(...classes)
	}, [cvd])
	const activeMode = CVD_MODES.find((m) => m.value === cvd)

	const { copied: linkCopied, trigger: linkTrigger } = useCopied()
	const copyLink = () => {
		navigator.clipboard.writeText(window.location.href)
		linkTrigger()
	}

	const status =
		notice ??
		(saveState === 'saved'
			? 'Saved'
			: saveState === 'failed'
				? 'Not saved in this browser'
				: '')

	return (
		<>
			<div className='container mx-auto px-s py-2xs flex flex-wrap items-center gap-x-xs gap-y-3xs text-bar-ink'>
				<div className='flex items-center gap-3xs'>
					<button
						type='button'
						onClick={onUndo}
						disabled={!canUndo}
						aria-keyshortcuts='Control+Z Meta+Z'
						title='Undo (Ctrl+Z)'
						className={buttonClass('bar')}
					>
						<Icon viewBox='0 0 512 512' path={UNDO_PATH} />
						<Label>Undo</Label>
					</button>
					<button
						type='button'
						onClick={onRedo}
						disabled={!canRedo}
						aria-keyshortcuts='Control+Shift+Z Meta+Shift+Z Control+Y'
						title='Redo (Ctrl+Shift+Z)'
						className={buttonClass('bar')}
					>
						<Icon viewBox='0 0 512 512' path={UNDO_PATH} className='-scale-x-100' />
						<Label>Redo</Label>
					</button>
				</div>

				<p
					role='status'
					title={
						saveState === 'failed'
							? 'This browser blocks local storage. The link still holds your system.'
							: 'Your system is saved in this browser, and in the link.'
					}
					className='flex items-center gap-3xs text-step--2 font-roboto-condensed text-bar-muted'
				>
					{!notice && saveState === 'saved' && (
						<Icon viewBox='0 0 448 512' path={CHECK_PATH} className='w-3 h-3' />
					)}
					{status}
				</p>

				<div className='ml-auto flex flex-wrap items-center gap-3xs'>
					{activeMode && (
						<span className='inline-flex items-center gap-3xs h-8 rounded-sm bg-accent text-accent-ink pl-xs pr-3xs text-step--2 font-roboto-condensed'>
							{activeMode.label}
							<button
								type='button'
								onClick={() => setCvd(null)}
								aria-label={`Stop simulating ${activeMode.label.toLowerCase()}`}
								title='Back to full color'
								className='p-3xs rounded-sm hover:bg-accent-ink/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600'
							>
								<Icon viewBox='0 0 384 512' path={CLOSE_PATH} className='w-3 h-3' />
							</button>
						</span>
					)}
					<button
						type='button'
						popoverTarget={VISION_PANEL_ID}
						title='Simulate color vision deficiencies'
						className={buttonClass('bar')}
					>
						<Icon viewBox='0 0 576 512' path={EYE_PATH} />
						<Label>Vision</Label>
					</button>
					<button
						type='button'
						popoverTarget={SETTINGS_PANEL_ID}
						title='Screen widths and variable prefix'
						className={buttonClass('bar')}
					>
						<Icon viewBox='0 0 512 512' path={GEAR_PATH} />
						<Label>Settings</Label>
					</button>
					<button
						type='button'
						onClick={copyLink}
						aria-live='polite'
						title='Copy a link that reopens this exact system'
						className={buttonClass(linkCopied ? 'success' : 'bar')}
					>
						<Icon viewBox='0 0 640 512' path={LINK_PATH} />
						{linkCopied ? 'Link copied!' : <Label>Share</Label>}
					</button>
				</div>
			</div>

			<div
				id={SETTINGS_PANEL_ID}
				popover='auto'
				role='dialog'
				aria-labelledby='settings-title'
				className={PANEL_CLASS}
			>
				<div className='space-y-s'>
					<h2 id='settings-title' className='text-step-0 tracking-tight'>
						Settings
					</h2>
					<div className='space-y-2xs'>
						<GroupLabel>Screens</GroupLabel>
						<div className='grid grid-cols-2 gap-s'>
							<Field
								id='viewport-min'
								label='Mobile width'
								unit='px'
								min={0}
								value={minViewport}
								onChange={(v) => onViewportChange('minViewport', v)}
							/>
							<Field
								id='viewport-max'
								label='Desktop width'
								unit='px'
								min={0}
								value={maxViewport}
								onChange={(v) => onViewportChange('maxViewport', v)}
							/>
						</div>
						<p className='text-step--2 leading-snug'>
							Type, spacing, and the grid scale smoothly between these
							two screen widths. They are also the Figma modes.
						</p>
					</div>
					<div className='space-y-2xs'>
						<GroupLabel>Export</GroupLabel>
						<div className='grid grid-cols-[1fr_auto] gap-s items-start'>
							<div className='space-y-3xs'>
								<label
									htmlFor='export-prefix'
									className='block text-step--2 font-roboto-condensed font-bold'
								>
									Variable prefix{' '}
									<span className='font-normal'>(optional)</span>
								</label>
								<input
									id='export-prefix'
									type='text'
									placeholder='e.g. brand'
									aria-describedby='export-prefix-hint'
									onChange={(e) =>
										onPrefixChange(sanitizePrefix(e.target.value))
									}
									className={`${INPUT_CLASS} w-full font-mono`}
								/>
							</div>
							<div className='space-y-3xs'>
								<label
									htmlFor='export-color-format'
									className='block text-step--2 font-roboto-condensed font-bold'
								>
									Color values
								</label>
								<select
									id='export-color-format'
									value={colorFormat}
									onChange={(e) =>
										onColorFormatChange(e.target.value as ColorValueFormat)
									}
									className={INPUT_CLASS}
								>
									<option value='hex'>Hex</option>
									<option value='hsl'>HSL</option>
									<option value='rgb'>RGB</option>
								</select>
							</div>
						</div>
						<p id='export-prefix-hint' className='text-step--2 leading-snug'>
							The prefix starts every exported name:{' '}
							<code className='font-mono'>--brand-blue-500</code> in code,{' '}
							<code className='font-mono'>brand/blue/500</code> in Figma.
							Color values apply to the CSS and Tailwind files.
						</p>
					</div>
				</div>
			</div>

			<div
				id={VISION_PANEL_ID}
				popover='auto'
				role='dialog'
				aria-labelledby='vision-title'
				className={PANEL_CLASS}
			>
				<div className='space-y-s'>
					<div className='space-y-3xs'>
						<h2 id='vision-title' className='text-step-0 tracking-tight'>
							Simulate color vision
						</h2>
						<p className='text-step--2 leading-snug'>
							See the whole page the way people with a color-vision
							deficiency see it.
						</p>
					</div>
					<div className='grid grid-cols-2 gap-2xs'>
						{CVD_MODES.map(({ value, label, hint }) => (
							<button
								key={value}
								type='button'
								onClick={() => setCvd((cur) => (cur === value ? null : value))}
								aria-pressed={cvd === value}
								className={buttonClass(
									cvd === value ? 'selected' : 'secondary',
									'md'
								)}
							>
								{label}
								<span className='font-sans'>{hint}</span>
							</button>
						))}
					</div>
					{cvd && (
						<button
							type='button'
							onClick={() => setCvd(null)}
							className={buttonClass('ghost')}
						>
							Back to full color
						</button>
					)}
				</div>
			</div>
		</>
	)
}

export default GlobalBar
