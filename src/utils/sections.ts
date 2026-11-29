// The page's sections in workflow order: set the colors, then type, space,
// and the remaining foundations, then export. The order IS the numbering —
// the nav and each section heading show a section's step number (it
// replaced a per-section icon, which said less).

export const SECTIONS = [
	{ id: 'colors', label: 'Color scales' },
	{ id: 'type', label: 'Type scale' },
	{ id: 'space', label: 'Space & grid' },
	// "Foundations" until a review asked for "Details": the id stays, for
	// the /foundations redirect and the link's state.
	{ id: 'foundations', label: 'Details' },
	{ id: 'export', label: 'Export' },
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

export const stepOf = (id: SectionId): number =>
	SECTIONS.findIndex((s) => s.id === id) + 1

export const labelOf = (id: SectionId): string =>
	SECTIONS.find((s) => s.id === id)?.label ?? id
