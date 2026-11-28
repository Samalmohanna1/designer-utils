import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { colorUtils, type ColorValueFormat } from '../utils/colorUtils'
import {
	DEFAULT_TYPE_CONFIG,
	encodeConfig,
	type TypeScaleConfig,
} from '../utils/typeScale'
import {
	DEFAULT_SPACE,
	DEFAULT_GRID,
	encodeSpaceGrid,
	type SpaceConfig,
	type GridConfig,
} from '../utils/spaceScale'
import {
	DEFAULT_FOUNDATIONS,
	encodeFoundations,
	type FoundationsConfig,
} from '../utils/foundations'
import {
	STORAGE_KEYS,
	decodeSystemHash,
	encodeSystemHash,
	readSavedSystem,
	type SystemHashParts,
	type SystemState,
} from '../utils/systemExport'
import { useHashSync, useAutosave } from '../hooks/useHashSync'
import { useUndoHistory } from '../hooks/useUndoHistory'
import { buttonClass } from './buttonStyles'
import GlobalBar, { SETTINGS_PANEL_ID, type SaveState } from './GlobalBar'
import ColorSection, {
	defaultScales,
	scalesFromEntries,
	type ScaleState,
} from './ColorSection'
import TypeSection from './TypeSection'
import SpaceSection from './SpaceSection'
import FoundationsSection from './FoundationsSection'
import ExportSection from './ExportSection'

// Everything the page owns, as one value (the unit the URL hash serializes).
interface Snapshot {
	scales: ScaleState[]
	type: TypeScaleConfig
	space: SpaceConfig
	grid: GridConfig
	foundations: FoundationsConfig
}

// Decoded hash/autosave parts as a full snapshot, defaults where a part is
// missing. The viewport anchors are unified across configs — the type
// segment's anchors win, then space's — because the page has ONE viewport
// control; a legacy single-tool link would otherwise leave the configs
// disagreeing with each other and with the control.
const snapshotFromParts = (parts: SystemHashParts): Snapshot => {
	const type = parts.type ?? DEFAULT_TYPE_CONFIG
	const space = parts.spaceGrid?.space ?? DEFAULT_SPACE
	const grid = parts.spaceGrid?.grid ?? DEFAULT_GRID
	const viewportSource = parts.type ? type : parts.spaceGrid ? space : type
	const minViewport = viewportSource.minViewport
	const maxViewport = viewportSource.maxViewport
	return {
		scales: parts.palette
			? scalesFromEntries(parts.palette)
			: defaultScales(),
		type: { ...type, minViewport, maxViewport },
		space: { ...space, minViewport, maxViewport },
		grid: { ...grid, minViewport, maxViewport },
		foundations: parts.foundations ?? DEFAULT_FOUNDATIONS,
	}
}

const decodeSnapshot = (encoded: string): Snapshot | null => {
	const parts = decodeSystemHash(encoded)
	return parts ? snapshotFromParts(parts) : null
}

const SECTION_IDS = ['colors', 'type', 'space', 'foundations', 'export']

const SECTION_CLASS = 'scroll-mt-2xl mt-xl pt-xl border-t border-black-50'

// Where the global bar renders: a host in index.astro outside <main>, so the
// vision filter on main never reaches it.
const BAR_HOST_ID = 'app-bar'

// How long a bar notice ("Removed blue", "Undone") stays before the saved
// state comes back.
const NOTICE_MS = 5000

// The whole suite as one island: every section's state lives here, the
// combined URL hash (#p=…&t=…&s=…&f=…) serializes it, and the export section
// consumes it live.
const DesignSystemApp = () => {
	const [scales, setScales] = useState<ScaleState[]>(defaultScales)
	const [typeConfig, setTypeConfig] =
		useState<TypeScaleConfig>(DEFAULT_TYPE_CONFIG)
	const [space, setSpace] = useState<SpaceConfig>(DEFAULT_SPACE)
	const [grid, setGrid] = useState<GridConfig>(DEFAULT_GRID)
	const [foundations, setFoundations] =
		useState<FoundationsConfig>(DEFAULT_FOUNDATIONS)

	// Global, set in the bar's Settings, and not part of the shared state:
	// they only shape the export.
	const [prefix, setPrefix] = useState('')
	const [colorFormat, setColorFormat] = useState<ColorValueFormat>('hex')

	const applySnapshot = useCallback((s: Snapshot) => {
		setScales(s.scales)
		setTypeConfig(s.type)
		setSpace(s.space)
		setGrid(s.grid)
		setFoundations(s.foundations)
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

	// Per-section encodings (also the localStorage autosave payloads).
	const encoded = {
		p: colorUtils.encodePalette(scales),
		t: encodeConfig(typeConfig),
		s: encodeSpaceGrid(space, grid),
		f: encodeFoundations(foundations),
	}

	const snapshot = useMemo<Snapshot>(
		() => ({ scales, type: typeConfig, space, grid, foundations }),
		[scales, typeConfig, space, grid, foundations]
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

	// URL-hash persistence: one combined hash for the whole page. Legacy
	// per-tool links (#p=…, #t=…, …) parse as single-segment hashes.
	useHashSync({
		prefix: '#',
		value: snapshot,
		encode: (s) =>
			encodeSystemHash({
				p: colorUtils.encodePalette(s.scales),
				t: encodeConfig(s.type),
				s: encodeSpaceGrid(s.space, s.grid),
				f: encodeFoundations(s.foundations),
			}),
		decode: decodeSnapshot,
		onLoad: history.resetTo,
	})

	// Autosave each section under its own key (the keys predate the single
	// page; existing saves keep working).
	const [saveState, setSaveState] = useState<SaveState>('idle')
	const onSaved = useCallback(
		(ok: boolean) => setSaveState(ok ? 'saved' : 'failed'),
		[]
	)
	useAutosave(STORAGE_KEYS.palette, encoded.p, onSaved)
	useAutosave(STORAGE_KEYS.type, encoded.t, onSaved)
	useAutosave(STORAGE_KEYS.space, encoded.s, onSaved)
	useAutosave(STORAGE_KEYS.foundations, encoded.f, onSaved)

	// The bar's host only exists in the browser; until it's found, the
	// server and first client render match (no portal).
	const [barHost, setBarHost] = useState<HTMLElement | null>(null)
	useEffect(() => setBarHost(document.getElementById(BAR_HOST_ID)), [])

	// The previous session's autosave, captured in a lazy initializer. Null
	// when the URL carries state (the URL wins) or nothing real was saved.
	const [savedParts] = useState<SystemHashParts | null>(() => {
		if (typeof window === 'undefined') return null
		if (decodeSystemHash(window.location.hash.slice(1))) return null
		return readSavedSystem()
	})
	const [restoreOpen, setRestoreOpen] = useState(false)
	// Banner appears only after hydration so server and first client render
	// match.
	useEffect(() => {
		if (savedParts) setRestoreOpen(true)
	}, [savedParts])

	const restoreSaved = () => {
		if (!savedParts) return
		applySnapshot(snapshotFromParts(savedParts))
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

	// Live inputs for the export section and the foundations shadow swatches.
	const system = useMemo<SystemState>(
		() => ({
			palette: scales.map((s) => ({ name: s.name, color: s.color })),
			type: typeConfig,
			space,
			grid,
			foundations,
		}),
		[scales, typeConfig, space, grid, foundations]
	)
	const slugs = colorUtils.uniqueSlugs(scales.map((s) => s.name))
	const palette = scales.map((s, i) => ({ slug: slugs[i], color: s.color }))
	// The previews (space, radii, motion) draw in the user's first color, so
	// they show their system rather than this site's blue. There is always
	// at least one scale — the last one can't be removed.
	const previewColor = scales[0].color

	return (
		<>
			<h1 className='text-step-2 sm:text-step-3 mb-2xs tracking-tight uppercase'>
				Design System Foundations
			</h1>
			<p className='text-step--1 mb-s max-w-prose'>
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

			{/* The one viewport range every fluid scale interpolates across is
			    edited in the bar's Settings; this line keeps it in view. */}
			<p className='flex flex-wrap items-center gap-x-2xs mb-xl text-step--2'>
				<span>
					Screen widths: Mobile{' '}
					<span className='font-mono'>{typeConfig.minViewport}px</span>,
					Desktop{' '}
					<span className='font-mono'>{typeConfig.maxViewport}px</span>
				</span>
				<button
					type='button'
					popoverTarget={SETTINGS_PANEL_ID}
					aria-label='Change screen widths'
					className={buttonClass('ghost')}
				>
					Change
				</button>
			</p>

			<div id='colors' className='scroll-mt-2xl'>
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
				<ExportSection
					system={system}
					prefix={prefix}
					colorFormat={colorFormat}
				/>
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
						onPrefixChange={setPrefix}
						colorFormat={colorFormat}
						onColorFormatChange={setColorFormat}
					/>,
					barHost
				)}
		</>
	)
}

export default DesignSystemApp
