import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { colorUtils } from '../utils/colorUtils'
import { SECTIONS } from '../utils/sections'
import {
	DEFAULT_TYPE_CONFIG,
	type TypeScaleConfig,
} from '../utils/typeScale'
import {
	DEFAULT_SPACE,
	DEFAULT_GRID,
	screenWidthProblem,
	type SpaceConfig,
	type GridConfig,
} from '../utils/spaceScale'
import {
	DEFAULT_FOUNDATIONS,
	type FoundationsConfig,
} from '../utils/foundations'
import {
	STORAGE_KEY,
	decodeSystem,
	encodeSystem,
	readSavedSystem,
	type SharedSystem,
} from '../utils/systemLink'
import { useHashSync, useAutosave } from '../hooks/useHashSync'
import { useUndoHistory } from '../hooks/useUndoHistory'
import { buttonClass } from './buttonStyles'
import GlobalBar, { type SaveState } from './GlobalBar'
import ColorSection, {
	defaultScales,
	scalesFromEntries,
	type ScaleState,
} from './ColorSection'
import TypeSection from './TypeSection'
import SpaceSection from './SpaceSection'
import FoundationsSection from './FoundationsSection'
import ExportSection from './ExportSection'

// Everything the page owns, as one value: the unit undo steps through, and
// what the share link and the autosave carry.
interface Snapshot {
	scales: ScaleState[]
	type: TypeScaleConfig
	space: SpaceConfig
	grid: GridConfig
	foundations: FoundationsConfig
	prefix: string
}

const snapshotFrom = ({ palette, ...rest }: SharedSystem): Snapshot => ({
	...rest,
	scales: scalesFromEntries(palette),
})

const sharedFrom = ({ scales, ...rest }: Snapshot): SharedSystem => ({
	...rest,
	palette: scales.map((s) => ({ name: s.name, color: s.color })),
})

const decodeSnapshot = (encoded: string): Snapshot | null => {
	const shared = decodeSystem(encoded)
	return shared ? snapshotFrom(shared) : null
}

const encodeSnapshot = (snapshot: Snapshot): string =>
	encodeSystem(sharedFrom(snapshot))

const SECTION_IDS: readonly string[] = SECTIONS.map((s) => s.id)

// A rule and one step of space either side: enough to separate sections
// without pushing the content down the page.
const SECTION_CLASS = 'scroll-mt-xl mt-l pt-l border-t border-black-50'

// Where the global bar renders: a host in index.astro outside <main>, so the
// vision filter on main never reaches it.
const BAR_HOST_ID = 'app-bar'

// How long a bar notice ("Removed blue", "Undone") stays before the saved
// state comes back.
const NOTICE_MS = 5000

// The whole suite as one island: every section's state lives here, one
// string (utils/systemLink) carries it in the URL hash and the autosave, and
// the export section consumes it live.
const DesignSystemApp = () => {
	const [scales, setScales] = useState<ScaleState[]>(defaultScales)
	const [typeConfig, setTypeConfig] =
		useState<TypeScaleConfig>(DEFAULT_TYPE_CONFIG)
	const [space, setSpace] = useState<SpaceConfig>(DEFAULT_SPACE)
	const [grid, setGrid] = useState<GridConfig>(DEFAULT_GRID)
	const [foundations, setFoundations] =
		useState<FoundationsConfig>(DEFAULT_FOUNDATIONS)

	// Global, set in the bar: it shapes the export, and the link carries it
	// so a teammate exports the same names.
	const [prefix, setPrefix] = useState('')

	const applySnapshot = useCallback((s: Snapshot) => {
		setScales(s.scales)
		setTypeConfig(s.type)
		setSpace(s.space)
		setGrid(s.grid)
		setFoundations(s.foundations)
		setPrefix(s.prefix)
	}, [])

	// The one viewport control: the anchors live in the type/space/grid
	// configs (the engines and share links need them there) but are only ever
	// written together, so they can't drift apart.
	const setViewport = (
		key: 'minViewport' | 'maxViewport',
		value: number
	) => {
		setTypeConfig((c) => ({ ...c, [key]: value }))
		setSpace((s) => ({ ...s, [key]: value }))
		setGrid((g) => ({ ...g, [key]: value }))
	}

	const snapshot = useMemo<Snapshot>(
		() => ({ scales, type: typeConfig, space, grid, foundations, prefix }),
		[scales, typeConfig, space, grid, foundations, prefix]
	)

	// Every change to the snapshot is undoable; loading a shared link is the
	// starting point instead (resetTo), not a step to undo back past.
	const history = useUndoHistory(snapshot, applySnapshot)

	const [notice, setNotice] = useState<string | null>(null)
	const noticeTimer = useRef<number | undefined>(undefined)
	const notify = useCallback((message: string) => {
		setNotice(message)
		window.clearTimeout(noticeTimer.current)
		noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS)
	}, [])
	useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

	const { canUndo, canRedo, undo, redo } = history
	const undoWithNotice = useCallback(() => {
		if (!canUndo) return
		undo()
		notify('Undone')
	}, [canUndo, undo, notify])
	const redoWithNotice = useCallback(() => {
		if (!canRedo) return
		redo()
		notify('Redone')
	}, [canRedo, redo, notify])

	// The URL hash and the autosave hold the same string. Links from before
	// format 2 (#p=…&t=…) still load; the hash moves to format 2 with the
	// first change.
	useHashSync({
		prefix: '#',
		value: snapshot,
		encode: encodeSnapshot,
		decode: decodeSnapshot,
		onLoad: history.resetTo,
	})

	const [saveState, setSaveState] = useState<SaveState>('idle')
	const onSaved = useCallback(
		(ok: boolean) => setSaveState(ok ? 'saved' : 'failed'),
		[]
	)
	useAutosave(STORAGE_KEY, encodeSnapshot(snapshot), onSaved)

	// The bar's host only exists in the browser; until it's found, the
	// server and first client render match (no portal).
	const [barHost, setBarHost] = useState<HTMLElement | null>(null)
	useEffect(() => setBarHost(document.getElementById(BAR_HOST_ID)), [])

	// The previous session's autosave, captured in a lazy initializer. Null
	// when the URL carries state (the URL wins) or nothing real was saved.
	const [savedSystem] = useState<SharedSystem | null>(() => {
		if (typeof window === 'undefined') return null
		if (decodeSystem(window.location.hash.slice(1))) return null
		return readSavedSystem()
	})
	const [restoreOpen, setRestoreOpen] = useState(false)
	// Banner appears only after hydration so server and first client render
	// match.
	useEffect(() => {
		if (savedSystem) setRestoreOpen(true)
	}, [savedSystem])

	const restoreSaved = () => {
		if (!savedSystem) return
		applySnapshot(snapshotFrom(savedSystem))
		setRestoreOpen(false)
	}

	// The old per-tool routes redirect here as /?go=<section> (keeping any
	// legacy hash); scroll to the section and drop the query.
	useEffect(() => {
		const go = new URLSearchParams(window.location.search).get('go')
		if (!go) return
		window.history.replaceState(
			null,
			'',
			`${window.location.pathname}${window.location.hash}`
		)
		if (SECTION_IDS.includes(go)) {
			document.getElementById(go)?.scrollIntoView()
		}
	}, [])

	// Live input for the export section.
	const system = useMemo(() => sharedFrom(snapshot), [snapshot])
	const slugs = colorUtils.uniqueSlugs(scales.map((s) => s.name))
	const palette = scales.map((s, i) => ({ slug: slugs[i], color: s.color }))
	// The previews (space, radii) draw in the user's first color, so
	// they show their system rather than this site's blue. There is always
	// at least one scale — the last one can't be removed.
	const previewColor = scales[0].color

	return (
		<>
			<h1 className='text-step-2 sm:text-step-3 mb-2xs tracking-tight uppercase'>
				Design System Foundations
			</h1>
			<p className='text-step--1 mb-m max-w-prose'>
				Set up a design system's foundations, then export them as Figma
				variables and code.
			</p>

			{restoreOpen && (
				<div
					role='status'
					className='flex flex-wrap items-center gap-2xs mb-s p-xs bg-yellow-100 border border-yellow-600 rounded-lg text-step--2'
				>
					<span className='font-roboto-condensed'>
						You have a design system saved from last time. Restore
						it?
					</span>
					<div className='flex gap-2xs ml-auto'>
						<button
							onClick={restoreSaved}
							className={buttonClass('primary')}
						>
							Restore
						</button>
						<button
							onClick={() => setRestoreOpen(false)}
							className={buttonClass('secondary')}
						>
							Dismiss
						</button>
					</div>
				</div>
			)}

			<div id='colors' className='scroll-mt-xl'>
				<ColorSection
					scales={scales}
					setScales={setScales}
					onNotice={notify}
				/>
			</div>

			{/* Sections are separated by a rule and space, not by boxes — the
			    page card is the only container. */}
			<div id='type' className={SECTION_CLASS}>
				<TypeSection config={typeConfig} onChange={setTypeConfig} />
			</div>

			<div id='space' className={SECTION_CLASS}>
				<SpaceSection
					space={space}
					grid={grid}
					previewColor={previewColor}
					onSpaceChange={setSpace}
					onGridChange={setGrid}
				/>
			</div>

			<div id='foundations' className={SECTION_CLASS}>
				<FoundationsSection
					config={foundations}
					onChange={setFoundations}
					palette={palette}
					previewColor={previewColor}
				/>
			</div>

			<div id='export' className={SECTION_CLASS}>
				<ExportSection system={system} prefix={prefix} />
			</div>

			{barHost &&
				createPortal(
					<GlobalBar
						canUndo={canUndo}
						canRedo={canRedo}
						onUndo={undoWithNotice}
						onRedo={redoWithNotice}
						saveState={saveState}
						notice={notice}
						minViewport={typeConfig.minViewport}
						maxViewport={typeConfig.maxViewport}
						onViewportChange={setViewport}
						screenWidthProblem={(key, value) =>
							screenWidthProblem(grid, key, value)
						}
						prefix={prefix}
						onPrefixChange={setPrefix}
					/>,
					barHost
				)}
		</>
	)
}

export default DesignSystemApp
