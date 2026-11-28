// A tool's body: the controls in a narrow column, and what they make on a
// canvas beside them. From lg the controls stay in view (sticky) while the
// preview scrolls, so a change and its result are on screen together —
// controls and preview stacked full width made every section look alike
// and kept the type scale's fields and its preview a scroll apart.
const SplitLayout: React.FC<{
	controls: React.ReactNode
	// The canvas's accessible name, e.g. "Type scale preview".
	previewLabel: string
	children: React.ReactNode
}> = ({ controls, previewLabel, children }) => (
	<div className='grid items-start gap-m lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]'>
		<div className='space-y-s lg:sticky lg:top-20'>{controls}</div>
		<div
			role='region'
			aria-label={previewLabel}
			className='min-w-0 rounded-lg border border-black-100 bg-cream-300 p-s'
		>
			{children}
		</div>
	</div>
)

export default SplitLayout
