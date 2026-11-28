import { useCallback, useEffect, useReducer, useRef } from 'react'
import {
	createHistory,
	record,
	redo as redoStep,
	undo as undoStep,
	type History,
} from '../utils/history'

// Same slices by reference: what writing a stored snapshot back produces
// (the caller rebuilds the snapshot object, but from the same slices).
const sameSlices = <T extends object>(a: T, b: T): boolean =>
	(Object.keys(a) as (keyof T)[]).every((k) => a[k] === b[k])

// Undo/redo over one snapshot value the caller owns (rules in
// utils/history). The hook watches the value, and every change it didn't
// make itself is recorded. `apply` writes a stored snapshot back into the
// caller's state.
export function useUndoHistory<T extends object>(
	value: T,
	apply: (snapshot: T) => void
) {
	const applyRef = useRef(apply)
	applyRef.current = apply

	const history = useRef<History<T>>(createHistory(value))
	// The snapshot being written back by undo/redo/resetTo. When the value
	// arrives matching it, the history already reflects it.
	const writing = useRef<T | null>(null)
	const [, rerender] = useReducer((n: number) => n + 1, 0)

	useEffect(() => {
		const h = history.current
		if (value === h.present) return
		const target = writing.current
		writing.current = null
		history.current =
			target && sameSlices(value, target)
				? { ...h, present: value }
				: record(h, value, Date.now())
		rerender()
	}, [value])

	const go = useCallback((next: History<T>) => {
		if (next === history.current) return
		history.current = next
		writing.current = next.present
		applyRef.current(next.present)
		rerender()
	}, [])

	const undo = useCallback(() => go(undoStep(history.current)), [go])
	const redo = useCallback(() => go(redoStep(history.current)), [go])
	// Load a snapshot as the starting point (a shared link on mount): it
	// replaces the defaults without becoming something to undo back past.
	const resetTo = useCallback((snapshot: T) => go(createHistory(snapshot)), [go])

	return {
		undo,
		redo,
		resetTo,
		canUndo: history.current.past.length > 0,
		canRedo: history.current.future.length > 0,
	}
}
