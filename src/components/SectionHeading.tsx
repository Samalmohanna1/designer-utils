import { labelOf, stepOf, type SectionId } from '../utils/sections'

// A section's h2: its step number (the same one the nav shows), the title,
// and an optional slot for section-wide actions on the right. The title
// comes from utils/sections, so the nav and the heading can't disagree.
const SectionHeading: React.FC<{
	section: SectionId
	actions?: React.ReactNode
}> = ({ section, actions }) => (
	<div className='flex flex-wrap items-center justify-between gap-2xs mb-2xs'>
		<h2 className='flex items-center gap-2xs text-step-1 sm:text-step-2 tracking-tight uppercase'>
			{/* No letter-spacing: the heading's tight tracking pushed the
			    digit half a pixel right of center. */}
			<span
				aria-hidden='true'
				className='inline-flex items-center justify-center shrink-0 w-[1.3em] h-[1.3em] rounded-full border-2 border-current text-[0.55em] leading-none tracking-normal tabular-nums'>
				<span className='trim-to-caps'>{stepOf(section)}</span>
			</span>
			{labelOf(section)}
		</h2>
		{actions}
	</div>
)

export default SectionHeading
