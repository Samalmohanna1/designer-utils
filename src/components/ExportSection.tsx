import { useMemo, useState } from 'react'
import CodePreview from './CodePreview'
import CopyButton from './CopyButton'
import ExportRow from './ExportRow'
import MoreInfo from './MoreInfo'
import SectionHeading from './SectionHeading'
import { SETTINGS_PANEL_ID } from './GlobalBar'
import { buttonClass } from './buttonStyles'
import { type ColorValueFormat } from '../utils/colorUtils'
import { foundationsToSvg } from '../utils/foundations'
import { copySvg } from '../utils/clipboard'
import { downloadFile } from '../utils/download'
import { zipFiles } from '../utils/zip'
import {
	FIGMA_COLLECTIONS,
	FIGMA_UNSUPPORTED,
	systemCss,
	systemMarkdown,
	systemTailwind,
	systemTokenFiles,
	type SystemState,
} from '../utils/systemExport'

type CodeFormat = 'css' | 'tailwind4' | 'markdown'

// Each saves under its real extension, so a download drops straight into a
// codebase.
const CODE_FILES: {
	value: CodeFormat
	title: string
	description: string
	filename: string
	language: 'css' | 'markdown'
}[] = [
	{
		value: 'css',
		title: 'CSS',
		description: 'Custom properties for every layer, with a dark-mode block.',
		filename: 'design-system.css',
		language: 'css',
	},
	{
		value: 'tailwind4',
		title: 'Tailwind 4',
		description: '@theme tokens, with a .dark override.',
		filename: 'design-system-tailwind.css',
		language: 'css',
	},
	{
		value: 'markdown',
		title: 'Style guide',
		description: 'A Markdown page of every color, with contrast notes.',
		filename: 'design-system.md',
		language: 'markdown',
	},
]

const ZIP_NAME = 'design-system-figma.zip'

const COLOR_FORMAT_LABELS: Record<ColorValueFormat, string> = {
	hex: 'Hex',
	hsl: 'HSL',
	rgb: 'RGB',
}

const DownloadIcon = () => (
	<svg
		xmlns='http://www.w3.org/2000/svg'
		viewBox='0 0 512 512'
		aria-hidden='true'
		className='w-3 h-3 fill-current shrink-0'
	>
		<path d='M288 32c0-17.7-14.3-32-32-32s-32 14.3-32 32v242.7l-73.4-73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l128 128c12.5 12.5 32.8 12.5 45.3 0l128-128c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L288 274.7V32zM64 352c-35.3 0-64 28.7-64 64v32c0 35.3 28.7 64 64 64h384c35.3 0 64-28.7 64-64v-32c0-35.3-28.7-64-64-64H346.5l-45.3 45.3c-25 25-65.5 25-90.5 0L165.5 352H64z' />
	</svg>
)

// A small group label over each list. An h3, but quiet: the rows are the
// content, the label only says where they're going.
const GroupLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
	<h3 className='text-step--2 uppercase tracking-wide'>
		{children}
	</h3>
)

// The one export surface, as a list of what you can take away: the Figma
// files, then the code files, each with its own actions. The prefix and
// color values are set in the bar's Settings (they're global), and shown
// here with a way to change them.
const ExportSection: React.FC<{
	system: SystemState
	prefix: string
	colorFormat: ColorValueFormat
}> = ({ system, prefix, colorFormat }) => {
	const [preview, setPreview] = useState<CodeFormat | null>(null)

	const tokenFiles = useMemo(
		() => systemTokenFiles(system, prefix),
		[system, prefix]
	)
	const code = useMemo<Record<CodeFormat, string>>(
		() => ({
			css: systemCss(system, colorFormat, prefix),
			tailwind4: systemTailwind(system, colorFormat, prefix),
			markdown: systemMarkdown(system),
		}),
		[system, colorFormat, prefix]
	)

	const downloadZip = () =>
		downloadFile(
			ZIP_NAME,
			zipFiles(tokenFiles.map((f) => ({ path: f.path, contents: f.json })))
		)

	const collections = FIGMA_COLLECTIONS.map(
		(c) => `${c.name} (${c.modes.map((m) => m.name).join(', ')})`
	).join(', ')
	const unsupported = FIGMA_UNSUPPORTED.map((u) => u.label.toLowerCase()).join(
		' or '
	)

	return (
		<>
			<SectionHeading section='export'>Export</SectionHeading>
			<p className='text-step--1 mb-2xs max-w-prose'>
				Everything above, as files for Figma and your codebase.
			</p>
			<p className='flex flex-wrap items-center gap-x-2xs mb-l text-step--2'>
				<span>
					Prefix:{' '}
					{prefix ? <code className='font-mono'>{prefix}</code> : 'none'}
					{' · '}Colors as {COLOR_FORMAT_LABELS[colorFormat]}
				</span>
				<button
					type='button'
					popoverTarget={SETTINGS_PANEL_ID}
					aria-label='Change export settings'
					className={buttonClass('ghost')}
				>
					Change
				</button>
			</p>

			<GroupLabel>For Figma</GroupLabel>
			<ul className='divide-y divide-black-50 border-b border-black-50 mb-2xs'>
				<ExportRow
					title='Variables'
					description={`Three collections, one file per mode: ${collections}.`}
					actions={
						<button
							type='button'
							onClick={downloadZip}
							className={buttonClass('primary')}
						>
							<DownloadIcon />
							Download .zip
						</button>
					}
				/>
				<ExportRow
					title='Shadows & easings'
					description={`Figma has no variables for ${unsupported}. Paste these as layers instead.`}
					actions={
						<CopyButton
							label='Copy shadows & easings'
							onCopy={(done) =>
								copySvg(foundationsToSvg(system.foundations), done)
							}
						/>
					}
				/>
			</ul>
			<MoreInfo summary='How to import into Figma'>
				<ol className='list-decimal pl-s space-y-3xs'>
					<li>
						Unzip the download. It has a folder for each collection.
					</li>
					<li>
						In Figma, open Variables, create a collection with the
						folder&rsquo;s name, and drag that folder&rsquo;s files in.
						Each file becomes a mode.
					</li>
					<li>
						Paste the shadows &amp; easings on the canvas, select an
						elevation card, and choose &ldquo;Create style from
						selection&rdquo; to make its effect style.
					</li>
				</ol>
				<p>
					To update one mode later, right-click it in Figma, choose
					&ldquo;Import mode&rdquo;, and pick that mode&rsquo;s file.
					Values are converted for Figma: sizes in px, durations in
					seconds. The code files keep rem and ms.
				</p>
			</MoreInfo>

			<div className='mt-l'>
				<GroupLabel>For code</GroupLabel>
				<ul className='divide-y divide-black-50 border-b border-black-50'>
					{CODE_FILES.map((f) => {
						const open = preview === f.value
						const previewId = `preview-${f.value}`
						return (
							<ExportRow
								key={f.value}
								title={f.title}
								description={f.description}
								actions={
									<>
										<button
											type='button'
											onClick={() => setPreview(open ? null : f.value)}
											aria-expanded={open}
											aria-controls={open ? previewId : undefined}
											aria-label={`Preview ${f.title}`}
											className={buttonClass(open ? 'selected' : 'ghost')}
										>
											Preview
										</button>
										<CopyButton
											label={`Copy ${f.title}`}
											onCopy={(done) => {
												navigator.clipboard.writeText(code[f.value])
												done()
											}}
										/>
										<button
											type='button'
											onClick={() =>
												downloadFile(f.filename, code[f.value])
											}
											aria-label={`Download ${f.filename}`}
											title={f.filename}
											className={buttonClass('secondary')}
										>
											<DownloadIcon />
											Download
										</button>
									</>
								}
							>
								{open && (
									<CodePreview
										id={previewId}
										code={code[f.value]}
										language={f.language}
									/>
								)}
							</ExportRow>
						)
					})}
				</ul>
			</div>
		</>
	)
}

export default ExportSection
