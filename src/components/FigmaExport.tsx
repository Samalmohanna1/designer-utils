import { useMemo } from 'react'
import SubHeading from './SubHeading'
import MoreInfo from './MoreInfo'
import { buttonClass } from './buttonStyles'
import { foundationsToSvg } from '../utils/foundations'
import { copySvg } from '../utils/clipboard'
import { downloadFile } from '../utils/download'
import { zipFiles } from '../utils/zip'
import { useCopied } from '../hooks/useCopied'
import {
	FIGMA_COLLECTIONS,
	FIGMA_UNSUPPORTED,
	systemTokenFiles,
	type SystemState,
} from '../utils/systemExport'

const ZIP_NAME = 'design-system-figma.zip'

const DownloadIcon = () => (
	<svg
		xmlns='http://www.w3.org/2000/svg'
		viewBox='0 0 512 512'
		aria-hidden='true'
		className='w-3 h-3 fill-current'
	>
		<path d='M288 32c0-17.7-14.3-32-32-32s-32 14.3-32 32v242.7l-73.4-73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l128 128c12.5 12.5 32.8 12.5 45.3 0l128-128c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L288 274.7V32zM64 352c-35.3 0-64 28.7-64 64v32c0 35.3 28.7 64 64 64h384c35.3 0 64-28.7 64-64v-32c0-35.3-28.7-64-64-64H346.5l-45.3 45.3c-25 25-65.5 25-90.5 0L165.5 352H64z' />
	</svg>
)

// The Figma half of the export: what lands in Figma (one card per variable
// collection, a download per mode), one .zip of the lot, and the layers for
// what Figma has no variable type for. No JSON preview — the files are for
// the importer, not for reading.
const FigmaExport: React.FC<{ system: SystemState; prefix: string }> = ({
	system,
	prefix,
}) => {
	const files = useMemo(
		() => systemTokenFiles(system, prefix),
		[system, prefix]
	)

	const downloadZip = () =>
		downloadFile(
			ZIP_NAME,
			zipFiles(files.map((f) => ({ path: f.path, contents: f.json })))
		)

	const { copied, trigger } = useCopied()
	const copyLayers = () => copySvg(foundationsToSvg(system.foundations), trigger)

	const unsupported = FIGMA_UNSUPPORTED.map((u) => u.label.toLowerCase()).join(
		' or '
	)

	return (
		<>
			<SubHeading>For Figma</SubHeading>
			<p className='text-step--1 mb-s max-w-prose'>
				Three variable collections, one file per mode.
			</p>
			<ul className='grid gap-s md:grid-cols-3 mb-s'>
				{FIGMA_COLLECTIONS.map((collection) => (
					<li
						key={collection.name}
						className='p-xs rounded-lg border border-black-50 space-y-2xs'
					>
						<h4 className='text-step-0 font-roboto-condensed font-bold'>
							{collection.name}
						</h4>
						<p className='text-step--2'>{collection.holds}</p>
						<ul className='flex flex-wrap gap-3xs'>
							{files
								.filter((f) => f.collection === collection.name)
								.map((f) => (
									<li key={f.filename}>
										<button
											type='button'
											onClick={() => downloadFile(f.filename, f.json)}
											aria-label={`Download ${f.filename}`}
											title={`Download ${f.filename}`}
											className={buttonClass('secondary')}
										>
											<DownloadIcon />
											{f.mode}
										</button>
									</li>
								))}
						</ul>
					</li>
				))}
			</ul>
			<div className='flex flex-wrap items-center gap-2xs'>
				<button
					type='button'
					onClick={downloadZip}
					className={buttonClass('primary', 'md')}
				>
					<DownloadIcon />
					Download all (.zip)
				</button>
				<button
					type='button'
					onClick={copyLayers}
					aria-live='polite'
					className={buttonClass(copied ? 'success' : 'secondary', 'md')}
				>
					{copied ? 'Copied! Paste in Figma' : 'Copy shadows & easings'}
				</button>
			</div>
			<p className='text-step--2 mt-2xs mb-s max-w-prose'>
				Figma has no variables for {unsupported}, so those copy as layers
				to paste instead.
			</p>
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
				</p>
				<p>
					Values are converted for Figma: sizes in px, durations in
					seconds. The code formats keep rem and ms.
				</p>
			</MoreInfo>
		</>
	)
}

export default FigmaExport
