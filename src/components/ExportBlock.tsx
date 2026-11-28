import { useEffect, useRef, useState } from 'react'
import Prism from 'prismjs'
import 'prismjs/themes/prism-tomorrow.css'
import 'prismjs/components/prism-css'
import 'prismjs/components/prism-markdown'
import { downloadFile } from '../utils/download'
import { useCopied } from '../hooks/useCopied'
import { buttonClass } from './buttonStyles'

interface ExportBlockProps {
	code: string
	language: 'css' | 'markdown'
	// What Download saves the code as; its extension labels the button.
	filename: string
}

// Past this many lines the preview starts folded. A taste is enough to see
// the shape of the file; the full thing is one click away, and Copy and
// Download always take all of it.
const PREVIEW_LINES = 14

const extensionOf = (filename: string): string =>
	filename.slice(filename.lastIndexOf('.'))

// The export terminal: a Prism-highlighted preview of one code file, with
// Copy and Download.
const ExportBlock: React.FC<ExportBlockProps> = ({
	code,
	language,
	filename,
}) => {
	// Server HTML has no Prism markup; gate the language class until the
	// island hydrates so the first client render matches the server.
	const [isClient, setIsClient] = useState(false)
	useEffect(() => setIsClient(true), [])

	const codeRef = useRef<HTMLElement>(null)
	useEffect(() => {
		// Scoped to this block — highlightAll() would re-highlight the page.
		if (isClient && codeRef.current) Prism.highlightElement(codeRef.current)
	}, [code, language, isClient])

	const { copied, trigger, reset } = useCopied()
	useEffect(() => reset(), [code, reset])

	const [expanded, setExpanded] = useState(false)
	const lineCount = code.split('\n').length
	const folded = lineCount > PREVIEW_LINES && !expanded

	const copy = () => {
		navigator.clipboard.writeText(code)
		trigger()
	}

	return (
		<div className='rounded-lg overflow-hidden bg-code-bg text-code-fg'>
			<div className='relative'>
				<div className='absolute top-6 right-6 z-10 flex flex-wrap justify-end gap-2xs'>
					<button
						type='button'
						onClick={copy}
						aria-live='polite'
						className={buttonClass(copied ? 'success' : 'terminal', 'md')}
					>
						{copied ? 'Code copied!' : 'Copy code'}
					</button>
					<button
						type='button'
						onClick={() => downloadFile(filename, code)}
						className={buttonClass('terminal', 'md')}
					>
						Download {extensionOf(filename)}
					</button>
				</div>
				{/* `!`: Prism tags the <pre> too, and its unlayered theme's
				    `overflow: auto` outranks a layered utility. */}
				<pre
					id='code-preview'
					className={`p-s overflow-x-auto ${
						folded ? 'max-h-80 overflow-y-hidden!' : ''
					}`}
				>
					<code
						ref={codeRef}
						className={`text-sm sm:text-lg ${
							isClient ? `language-${language}` : ''
						}`}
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
						aria-controls='code-preview'
						className={buttonClass('terminal')}
					>
						{expanded ? 'Show less' : `Show all ${lineCount} lines`}
					</button>
				</div>
			)}
		</div>
	)
}

export default ExportBlock
