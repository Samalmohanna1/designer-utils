// How the previews draw a size, a radius, a column: in the site's own
// accent, the same yellow in both schemes. Alone it barely shows on the
// light canvas (about 1.2:1), so a shape also takes a black-400 outline,
// which flips with the scheme and clears 3:1 on the canvas in both (WCAG
// 1.4.11). (They drew in the first color scale until a review asked for the
// accent: a red brand scale turned every preview red.)
export const PREVIEW_SHAPE = 'bg-accent border border-black-400'

// A grid's gutter: a hatch of the same ink, so gutters read as space
// between the solid columns rather than as more columns.
export const GUTTER_HATCH =
	'repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-black-400) 45%, transparent) 0 2px, transparent 2px 6px)'
