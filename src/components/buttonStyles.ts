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

const SIZES: Record<ButtonSize, string> = {
	sm: 'px-xs py-3xs text-step--2',
	md: 'px-xs py-2xs text-step--1',
	icon: 'p-3xs',
}

export const buttonClass = (
	variant: ButtonVariant,
	size: ButtonSize = 'sm'
): string => `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`
