import { SECTION_ICONS, type SectionId } from '../utils/sectionIcons'

// A section's h2: the same icon the nav uses for that section, the title, and
// an optional slot for section-wide actions on the right.
const SectionHeading: React.FC<{
	section: SectionId
	children: React.ReactNode
	actions?: React.ReactNode
}> = ({ section, children, actions }) => (
	<div className='flex flex-wrap items-center justify-between gap-2xs mb-2xs'>
		<h2 className='flex items-center gap-2xs text-step-1 sm:text-step-2 tracking-tight uppercase'>
			<svg
				xmlns='http://www.w3.org/2000/svg'
				viewBox='0 0 512 512'
				aria-hidden='true'
				className='w-[0.75em] h-[0.75em] fill-current shrink-0'
			>
				<path d={SECTION_ICONS[section]} />
			</svg>
			{children}
		</h2>
		{actions}
	</div>
)

export default SectionHeading
