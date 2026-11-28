// The "how does this work?" layer, closed by default. Section intros stay one
// sentence and field hints one line; anything longer lives here, for the
// people who want it. Native <details>, so it is keyboard- and
// screen-reader-ready with no state.
const MoreInfo: React.FC<{
	summary: string
	children: React.ReactNode
}> = ({ summary, children }) => (
	<details className='group mb-s max-w-prose text-step--2'>
		<summary className='inline-flex items-center gap-3xs cursor-pointer font-roboto-condensed font-bold rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 [&::-webkit-details-marker]:hidden list-none'>
			<svg
				xmlns='http://www.w3.org/2000/svg'
				viewBox='0 0 320 512'
				aria-hidden='true'
				className='w-2 h-2 fill-current transition-transform group-open:rotate-90'
			>
				<path d='M310.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L242.7 256 73.4 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z' />
			</svg>
			{summary}
		</summary>
		<div className='mt-2xs space-y-2xs leading-relaxed'>{children}</div>
	</details>
)

export default MoreInfo
