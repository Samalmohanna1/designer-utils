// A sub-section's h3: sentence case and two steps below the section's h2, so
// the page reads as sections with parts rather than a run of near-equal
// headlines (one step apart, h3 at 30px sat too close to h2 at 37px).
const SubHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<h3 className='text-step-0 tracking-tight mb-2xs'>
		{children}
	</h3>
)

export default SubHeading
