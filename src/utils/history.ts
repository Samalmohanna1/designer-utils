// Undo/redo as pure state transitions over any snapshot value. The React
// side (hooks/useUndoHistory) only feeds it changes and writes snapshots
// back; the rules live here, where they can be tested.

// Edits closer together than this are one step, so typing "120" into a
// field or dragging a color picker undoes in one go rather than per
// keystroke or per pixel.
export const COALESCE_MS = 600
export const HISTORY_LIMIT = 100

export interface History<T> {
	past: T[]
	present: T
	future: T[]
	// When the last recorded edit happened; 0 after an undo, redo, or reset,
	// so the next edit always starts a step of its own.
	lastEditAt: number
}

export const createHistory = <T>(present: T): History<T> => ({
	past: [],
	present,
	future: [],
	lastEditAt: 0,
})

// A change the user made. A new edit drops anything that was undone.
export const record = <T>(h: History<T>, value: T, now: number): History<T> => {
	if (value === h.present) return h
	const sameStep = h.lastEditAt > 0 && now - h.lastEditAt <= COALESCE_MS
	return {
		past: sameStep ? h.past : [...h.past, h.present].slice(-HISTORY_LIMIT),
		present: value,
		future: [],
		lastEditAt: now,
	}
}

export const undo = <T>(h: History<T>): History<T> =>
	h.past.length === 0
		? h
		: {
				past: h.past.slice(0, -1),
				present: h.past[h.past.length - 1],
				future: [...h.future, h.present],
				lastEditAt: 0,
		  }

export const redo = <T>(h: History<T>): History<T> =>
	h.future.length === 0
		? h
		: {
				past: [...h.past, h.present],
				present: h.future[h.future.length - 1],
				future: h.future.slice(0, -1),
				lastEditAt: 0,
		  }
