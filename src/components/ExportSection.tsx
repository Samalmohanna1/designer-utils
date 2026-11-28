import { useMemo, useState } from 'react'
import ExportBlock from './ExportBlock'
import FigmaExport from './FigmaExport'
import SectionHeading from './SectionHeading'
import SubHeading from './SubHeading'
import { type ColorValueFormat } from '../utils/colorUtils'
import {
	systemCss,
	systemMarkdown,
	systemTailwind,
	type SystemState,
} from '../utils/systemExport'

type CodeFormat = 'css' | 'tailwind4' | 'markdown'

// Each saves under its real extension, so a download drops straight into a
// codebase.
const CODE_FORMATS: { value: CodeFormat; label: string; filename: string }[] = [
	{ value: 'css', label: 'CSS', filename: 'design-system.css' },
	{ value: 'tailwind4', label: 'Tailwind 4', filename: 'design-system-tailwind.css' },
	{ value: 'markdown', label: 'Markdown guide', filename: 'design-system.md' },
]

const CONTROL_CLASS =
	'h-9 px-xs border border-black-100 rounded-sm bg-cream-50 text-step--2 focus:outline-hidden focus:ring-2 focus:ring-blue-600'

// Export-safe form of whatever the user types into the prefix field.
const sanitizePrefix = (raw: string): string =>
	raw
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9-]+/g, '-')
		.replace(/^-+|-+$/g, '')

// The one export surface, split by where the system is going: Figma
// (variable files) or the codebase (CSS / Tailwind / Markdown). `system` is
// the live state of every section above, so edits show up instantly.
const ExportSection: React.FC<{ system: SystemState }> = ({ system }) => {
	const [prefix, setPrefix] = useState('')
	const [format, setFormat] = useState<CodeFormat>('css')
	const [colorFormat, setColorFormat] = useState<ColorValueFormat>('hex')

	const code = useMemo(() => {
		switch (format) {
			case 'tailwind4':
				return systemTailwind(system, colorFormat, prefix)
			case 'markdown':
				return systemMarkdown(system)
			default:
				return systemCss(system, colorFormat, prefix)
		}
	}, [system, format, colorFormat, prefix])

	const current = CODE_FORMATS.find((f) => f.value === format)!

	return (
		<>
			<SectionHeading section='export'>Export</SectionHeading>
			<p className='text-step--1 mb-s max-w-prose'>
				Take the system into Figma as variables, and into your codebase
				as CSS.
			</p>

			<div className='space-y-3xs max-w-sm mb-l'>
				<label
					htmlFor='export-prefix'
					className='block text-step--2 font-roboto-condensed font-bold'
				>
					Variable prefix{' '}
					<span className='font-normal text-black-400'>(optional)</span>
				</label>
				<input
					id='export-prefix'
					type='text'
					placeholder='e.g. brand'
					aria-describedby='export-prefix-hint'
					onChange={(e) => setPrefix(sanitizePrefix(e.target.value))}
					className={`${CONTROL_CLASS} w-full font-mono`}
				/>
				<p id='export-prefix-hint' className='text-step--2 leading-snug'>
					Starts every name: <code className='font-mono'>--brand-blue-500</code>{' '}
					in code, <code className='font-mono'>brand/blue/500</code> in Figma.
				</p>
			</div>

			<div className='mb-l'>
				<FigmaExport system={system} prefix={prefix} />
			</div>

			<div>
				<SubHeading>For code</SubHeading>
				<div className='flex flex-wrap items-end gap-s mb-s'>
					<fieldset>
						<legend className='block text-step--2 font-roboto-condensed font-bold mb-3xs'>
							Format
						</legend>
						<div className='inline-flex flex-wrap gap-3xs rounded-sm border border-black-100 bg-cream-50 p-3xs'>
							{CODE_FORMATS.map((f) => (
								<label key={f.value} className='cursor-pointer'>
									<input
										type='radio'
										name='code-format'
										value={f.value}
										checked={format === f.value}
										onChange={() => setFormat(f.value)}
										className='peer sr-only'
									/>
									<span className='block rounded-xs px-xs py-3xs text-step--2 font-roboto-condensed hover:bg-black-50 peer-checked:bg-black-500 peer-checked:hover:bg-black-500 peer-checked:text-cream-100 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600'>
										{f.label}
									</span>
								</label>
							))}
						</div>
					</fieldset>
					{format !== 'markdown' && (
						<div className='space-y-3xs'>
							<label
								htmlFor='system-color-format'
								className='block text-step--2 font-roboto-condensed font-bold'
							>
								Color values
							</label>
							<select
								id='system-color-format'
								value={colorFormat}
								onChange={(e) =>
									setColorFormat(e.target.value as ColorValueFormat)
								}
								className={CONTROL_CLASS}
							>
								<option value='hex'>Hex</option>
								<option value='hsl'>HSL</option>
								<option value='rgb'>RGB</option>
							</select>
						</div>
					)}
				</div>
				<ExportBlock
					code={code}
					language={format === 'markdown' ? 'markdown' : 'css'}
					filename={current.filename}
				/>
			</div>
		</>
	)
}

export default ExportSection
