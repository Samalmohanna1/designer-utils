// Every button on the page is one of these. Class strings rather than a
// <Button> component, so each button keeps its own markup (icons, aria-live,
// aria-pressed) and only borrows the look.
//
//   primary    the section's main action (filled; the accent on hover)
//   secondary  everything else (outlined; a quiet tint on hover — the old
//              invert-to-black made every hover a flash)
//   ghost      low-emphasis, borderless
//   selected   the pressed state of an aria-pressed toggle
//   success    the brief "Copied!" state
//   danger     destructive (outlined; the danger fill on hover)
//   terminal   on the always-dark export terminal. Static code-fg / code-bg,
//              because the flipping cream fill vanished into it in dark mode.
//              Also the bar's one filled button (Export).
//   bar        borderless, on the always-dark global bar (static bar-* tokens).
//   active     a pressed toggle on the bar: the accent.

export type ButtonVariant =
	| 'primary'
	| 'secondary'
	| 'ghost'
	| 'selected'
	| 'success'
	| 'danger'
	| 'terminal'
	| 'bar'
	| 'active'

export type ButtonSize = 'sm' | 'md' | 'icon'

const BASE =
	'inline-flex items-center justify-center gap-2xs rounded-sm font-roboto-condensed transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-40 disabled:cursor-not-allowed'

const VARIANTS: Record<ButtonVariant, string> = {
	primary:
		'bg-black-500 text-cream-100 hover:bg-accent hover:text-accent-ink disabled:hover:bg-black-500 disabled:hover:text-cream-100',
	secondary:
		'border border-black-100 hover:bg-black-50 disabled:hover:bg-transparent',
	ghost: 'hover:bg-black-50 disabled:hover:bg-transparent',
	selected: 'border border-black-500 bg-black-500 text-cream-100',
	success: 'border border-success-line bg-success-soft text-success',
	danger:
		'border border-black-100 hover:bg-danger hover:text-danger-ink hover:border-danger',
	terminal:
		'font-bold bg-code-fg text-code-bg hover:bg-accent hover:text-accent-ink',
	bar: 'text-bar-ink hover:bg-bar-hover disabled:hover:bg-transparent',
	active: 'bg-accent text-accent-ink',
}

// Two control heights for the whole page, shared with the inputs and
// selects (CONTROL_HEIGHT): 32px for inline and row actions, 36px for a
// section's main action and for form fields. One label size at both, so a
// bigger button never reads as louder type. Mixed heights and sizes side by
// side were most of what made the export look uneven.
const SIZES: Record<ButtonSize, string> = {
	sm: 'h-8 px-xs text-step--2',
	md: 'h-9 px-s text-step--2',
	icon: 'h-8 w-8',
}

// Inputs and selects match the md button height.
export const CONTROL_HEIGHT = 'h-9'

// A select or single-line text input: the same border, fill, and focus ring
// as Field's number inputs, at a button height — md (36px) for form fields,
// sm (32px) when it sits in a row of sm buttons.
export const inputClass = (size: 'sm' | 'md' = 'md'): string =>
	`${size === 'sm' ? 'h-8' : CONTROL_HEIGHT} px-xs border border-black-100 rounded-sm bg-cream-50 text-step--2 focus:outline-hidden focus:ring-2 focus:ring-blue-600`

// A number field without the browser's spin buttons, which take the room a
// short field needs for its value (0.25 showed as "0.2"). The arrow keys
// still step it.
export const NO_SPIN =
	'[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'

// A narrow number field (a ladder's multiplier): the sm input height, with
// less padding than inputClass and no spin buttons.
export const NARROW_NUMBER = `h-8 px-2xs border border-black-100 rounded-sm bg-cream-50 text-step--2 font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-blue-600 ${NO_SPIN}`

export const buttonClass = (
	variant: ButtonVariant,
	size: ButtonSize = 'sm'
): string => `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`
