// One thing you can take away from the export: what it is, one line on what
// it's for, its actions on the right, and (for code) its preview underneath.
const ExportRow: React.FC<{
	title: string
	description: React.ReactNode
	actions: React.ReactNode
	children?: React.ReactNode
}> = ({ title, description, actions, children }) => (
	<li className='py-xs'>
		<div className='flex flex-wrap items-center gap-x-s gap-y-2xs'>
			<div className='min-w-0 flex-1 basis-sm'>
				<p className='font-roboto-condensed font-bold text-step--1 text-black-500'>
					{title}
				</p>
				<p className='text-step--2 leading-snug'>{description}</p>
			</div>
			<div className='flex flex-wrap items-center gap-3xs'>{actions}</div>
		</div>
		{children}
	</li>
)

export default ExportRow
