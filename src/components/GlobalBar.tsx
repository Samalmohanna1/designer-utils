import { useEffect, useState } from 'react'
import { buttonClass } from './buttonStyles'
import { useCopied } from '../hooks/useCopied'
import { CLOSE_PATH } from './icons'
import { sanitizeName } from '../utils/typeScale'

export type SaveState = 'idle' | 'saved' | 'failed'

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
// A circled exclamation mark: a value the bar won't take.
const WARNING_PATH =
	'M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zm0-384c13.3 0 24 10.7 24 24V264c0 13.3-10.7 24-24 24s-24-10.7-24-24V152c0-13.3 10.7-24 24-24zM224 352a32 32 0 1 1 64 0 32 32 0 1 1 -64 0z'
const CHECK_PATH =
	'M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z'
const EYE_PATH =
	'M288 32c-80.8 0-145.5 36.8-192.6 80.6C48.6 156 17.3 208 2.5 243.7c-3.3 7.9-3.3 16.7 0 24.6C17.3 304 48.6 356 95.4 399.4 142.5 443.2 207.2 480 288 480s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1 3.3-7.9 3.3-16.7 0-24.6-14.9-35.7-46.2-87.7-93-131.1C433.5 68.8 368.8 32 288 32zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64-7.1 0-13.9-1.2-20.3-3.3-5.5-1.8-11.9 1.6-11.7 7.4.3 6.9 1.3 13.8 3.2 20.7 13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-11.1-41.5-47.8-69.4-88.6-71.1-5.8-.2-9.2 6.1-7.4 11.7 2.1 6.4 3.3 13.2 3.3 20.3z'
const LINK_PATH =
	'M579.8 267.7c56.5-56.5 56.5-148 0-204.5-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6 31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C206.5 251.2 213 330 263 380c56.5 56.5 148 56.5 204.5 0l112.3-112.3zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5 50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372 74 321 105.5 289.5l112.2-112.3c31.5-31.5 82.5-31.5 114 0 27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C433.5 260.8 427 182 377 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z'

// Button labels show from xl, where the bar's fields leave room for them;
// below that the buttons are icons, and the label is still the button's
// accessible name.
const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<span className='sr-only xl:not-sr-only'>{children}</span>
)

// The bar's own fields: static bar tokens, so they stay legible on the
// always-dark strip. The edge clears 3:1 against the bar (SC 1.4.11).
const BAR_LABEL = 'text-step--2 font-roboto-condensed text-bar-muted'
const BAR_INPUT =
	'h-8 px-2xs rounded-sm border border-bar-edge bg-bar-hover text-bar-ink text-step--2 font-mono tabular-nums placeholder:text-bar-muted focus:outline-hidden focus:ring-2 focus:ring-blue-600'

const SCREENS_HINT_ID = 'screens-hint'
const PREFIX_HINT_ID = 'prefix-hint'
const STATUS_ID = 'bar-status'

// One screen width. Like Field on the page, it shows what's typed but
// commits only a width that works (`problem` says why one doesn't: mobile
// wider than desktop, or no room left for the grid's columns), and leaving
// the field puts the last good width back. The why goes to the bar's status
// line, `onProblem`: the bar has no room for a note under each field.
const ScreenWidth: React.FC<{
	id: string
	label: string
	value: number
	problem: (v: number) => string | null
	onProblem: (why: string | null) => void
	onChange: (v: number) => void
}> = ({ id, label, value, problem, onProblem, onChange }) => {
	const [draft, setDraft] = useState(String(value))
	useEffect(() => {
		setDraft((d) => (parseFloat(d) === value ? d : String(value)))
	}, [value])
	const whyNot = (v: number): string | null =>
		Number.isNaN(v) || v === value ? null : v < 1 ? 'At least 1px' : problem(v)
	const why = whyNot(parseFloat(draft))
	return (
		<div className='flex items-center gap-3xs'>
			<label htmlFor={id} className={BAR_LABEL}>
				{label}
				<span className='sr-only'> width</span>
			</label>
			<input
				id={id}
				type='number'
				inputMode='numeric'
				min={1}
				value={draft}
				aria-invalid={why ? true : undefined}
				aria-describedby={why ? `${STATUS_ID} ${SCREENS_HINT_ID}` : SCREENS_HINT_ID}
				onChange={(e) => {
					setDraft(e.target.value)
					const v = parseFloat(e.target.value)
					const next = whyNot(v)
					onProblem(next)
					if (!Number.isNaN(v) && v !== value && !next) onChange(v)
				}}
				onBlur={() => {
					setDraft(String(value))
					onProblem(null)
				}}
				className={`${BAR_INPUT} aria-[invalid=true]:border-accent w-18`}
			/>
		</div>
	)
}

// The variable prefix. The field shows what's typed, which isn't always
// export-safe yet ("brand-" on its way to "brand-co"), and commits the
// sanitized form; it resyncs when the prefix changes from elsewhere (undo,
// a restored save).
const PrefixInput: React.FC<{
	value: string
	onChange: (sanitized: string) => void
}> = ({ value, onChange }) => {
	const [draft, setDraft] = useState(value)
	useEffect(() => {
		setDraft((d) => (sanitizeName(d) === value ? d : value))
	}, [value])
	return (
		<input
			id='export-prefix'
			type='text'
			placeholder='none'
			value={draft}
			aria-describedby={PREFIX_HINT_ID}
			onChange={(e) => {
				setDraft(e.target.value)
				onChange(sanitizeName(e.target.value))
			}}
			className={`${BAR_INPUT} w-24`}
		/>
	)
}

// Vision opens as a native popover above the bar: top layer, Esc and
// click-outside to close, no positioning library. It sits on the page's own
// surface tokens. (No display utility on the popover itself — it would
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
	// Why a screen width won't work, or null (see ScreenWidth).
	screenWidthProblem: (
		key: 'minViewport' | 'maxViewport',
		value: number
	) => string | null
	prefix: string
	onPrefixChange: (sanitized: string) => void
}

// The strip along the bottom of the page: history, save state, the two
// global inputs (screen widths and the variable prefix, labelled in place
// rather than behind a "Settings" menu nobody could place), and the
// page-wide tools (vision simulation, share). Navigation is the top nav's
// job, so nothing here jumps to a section. Rendered by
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
	screenWidthProblem,
	prefix,
	onPrefixChange,
}) => {
	// A screen width the bar won't take, and why: it takes over the status
	// line while that field holds it.
	const [widthProblem, setWidthProblem] = useState<string | null>(null)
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
		widthProblem ??
		notice ??
		(saveState === 'saved'
			? 'Saved'
			: saveState === 'failed'
				? 'Not saved in this browser'
				: '')

	return (
		<>
			<div className='container mx-auto px-s py-2xs flex flex-wrap items-center gap-x-xs gap-y-2xs text-bar-ink'>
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
					id={STATUS_ID}
					role='status'
					title={
						saveState === 'failed'
							? 'This browser blocks local storage. The link still holds your system.'
							: 'Your system is saved in this browser, and in the link.'
					}
					className='flex items-center gap-3xs text-step--2 font-roboto-condensed text-bar-muted'
				>
					{widthProblem ? (
						<Icon viewBox='0 0 512 512' path={WARNING_PATH} className='w-3 h-3 text-accent' />
					) : (
						!notice &&
						saveState === 'saved' && (
							<Icon viewBox='0 0 448 512' path={CHECK_PATH} className='w-3 h-3' />
						)
					)}
					{status}
				</p>

				{/* The global inputs. From lg they share the row; below that they
				    take a row of their own (the page's bottom padding matches). */}
				<div className='order-last w-full lg:order-none lg:w-auto flex flex-wrap items-center gap-x-s gap-y-2xs'>
					<div
						role='group'
						aria-labelledby='screens-label'
						className='flex items-center gap-2xs'
					>
						<span id='screens-label' className={`${BAR_LABEL} sr-only sm:not-sr-only`}>
							Screen widths
						</span>
						<ScreenWidth
							id='viewport-min'
							label='Mobile'
							value={minViewport}
							problem={(v) => screenWidthProblem('minViewport', v)}
							onProblem={setWidthProblem}
							onChange={(v) => onViewportChange('minViewport', v)}
						/>
						<ScreenWidth
							id='viewport-max'
							label='Desktop'
							value={maxViewport}
							problem={(v) => screenWidthProblem('maxViewport', v)}
							onProblem={setWidthProblem}
							onChange={(v) => onViewportChange('maxViewport', v)}
						/>
						<span className={BAR_LABEL}>px</span>
						<span id={SCREENS_HINT_ID} className='sr-only'>
							Type, spacing, and the grid scale between these two widths.
							They are also the Figma modes.
						</span>
					</div>
					<div className='flex items-center gap-2xs'>
						<label htmlFor='export-prefix' className={BAR_LABEL}>
							Variable prefix
						</label>
						<PrefixInput value={prefix} onChange={onPrefixChange} />
						<span id={PREFIX_HINT_ID} className='sr-only'>
							Starts every exported name, like --brand-blue-500 in the
							CSS and brand/blue/500 in Figma.
						</span>
					</div>
				</div>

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
