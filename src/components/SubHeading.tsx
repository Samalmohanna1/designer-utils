// A sub-section's h3: sentence case and a step smaller than the section's h2,
// so the page reads as sections with parts rather than a run of equal
// headlines.
const SubHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<h3 className='text-step-0 sm:text-step-1 tracking-tight mb-2xs'>
		{children}
	</h3>
)

export default SubHeading
