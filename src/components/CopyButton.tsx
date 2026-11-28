import { useCopied } from '../hooks/useCopied'
import { buttonClass, type ButtonSize } from './buttonStyles'

// A Copy button with its own brief "Copied!" state. `onCopy` does the
// writing and calls `done` once it has, so text and SVG copies share it.
const CopyButton: React.FC<{
	onCopy: (done: () => void) => void
	// The accessible name when the visible "Copy" needs context ("Copy CSS").
	label: string
	size?: ButtonSize
}> = ({ onCopy, label, size = 'sm' }) => {
	const { copied, trigger } = useCopied()
	return (
		<button
			type='button'
			onClick={() => onCopy(trigger)}
			aria-label={label}
			aria-live='polite'
			className={buttonClass(copied ? 'success' : 'secondary', size)}
		>
			{copied ? 'Copied!' : 'Copy'}
		</button>
	)
}

export default CopyButton
