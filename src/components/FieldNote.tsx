// Why a field won't take what's typed. The words are black-400 (the notice
// red only makes AA as text on the canvas); the state is the notice-colored
// icon here and the field's border. Used by Field and the ladder editors.
const FieldNote: React.FC<{ id: string; children: React.ReactNode }> = ({
	id,
	children,
}) => (
	<p
		id={id}
		className='mt-3xs flex items-start gap-3xs text-step--2 leading-snug text-black-400'
	>
		<svg
			xmlns='http://www.w3.org/2000/svg'
			viewBox='0 0 512 512'
			aria-hidden='true'
			className='w-3 h-3 mt-[0.2em] shrink-0 fill-notice'
		>
			<path d='M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zm0-384c13.3 0 24 10.7 24 24V264c0 13.3-10.7 24-24 24s-24-10.7-24-24V152c0-13.3 10.7-24 24-24zM224 352a32 32 0 1 1 64 0 32 32 0 1 1 -64 0z' />
		</svg>
		{children}
	</p>
)

export default FieldNote
