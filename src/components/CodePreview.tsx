import { useEffect, useRef, useState } from 'react'
import Prism from 'prismjs'
import 'prismjs/themes/prism-tomorrow.css'
import 'prismjs/components/prism-css'
import 'prismjs/components/prism-markdown'
import { buttonClass } from './buttonStyles'

// Past this many lines the preview starts folded: a taste is enough to see
// the shape of the file, and Copy and Download always take all of it.
const PREVIEW_LINES = 14

// One export file, Prism-highlighted, opened from its row's Preview button.
// It only mounts once the island is live, so it highlights straight away.
const CodePreview: React.FC<{
	id: string
	code: string
	language: 'css' | 'markdown'
}> = ({ id, code, language }) => {
	const codeRef = useRef<HTMLElement>(null)
	useEffect(() => {
		// Scoped to this block — highlightAll() would re-highlight the page.
		if (codeRef.current) Prism.highlightElement(codeRef.current)
	}, [code, language])

	const [expanded, setExpanded] = useState(false)
	const lineCount = code.split('\n').length
	const folded = lineCount > PREVIEW_LINES && !expanded

	return (
		<div className='mt-2xs rounded-lg overflow-hidden bg-code-bg text-code-fg'>
			<div className='relative'>
				{/* `!`: Prism tags the <pre> too, and its unlayered theme's
				    `overflow: auto` outranks a layered utility. */}
				<pre
					id={id}
					className={`p-s m-0! overflow-x-auto ${
						folded ? 'max-h-80 overflow-y-hidden!' : ''
					}`}
				>
					<code
						ref={codeRef}
						className={`text-sm sm:text-base language-${language}`}
					>
						{code}
					</code>
				</pre>
				{folded && (
					<div
						aria-hidden='true'
						className='pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-code-bg'
					/>
				)}
			</div>
			{lineCount > PREVIEW_LINES && (
				<div className='flex justify-center border-t border-code-fg/20 p-2xs'>
					<button
						type='button'
						onClick={() => setExpanded((e) => !e)}
						aria-expanded={expanded}
						aria-controls={id}
						className={buttonClass('terminal')}
					>
						{expanded ? 'Show less' : `Show all ${lineCount} lines`}
					</button>
				</div>
			)}
		</div>
	)
}

export default CodePreview
