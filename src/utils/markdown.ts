// Building blocks for the Markdown style guide. Each engine writes its own
// section of it (colorUtils, typeScale, spaceScale, foundations), the way
// each writes its own CSS; systemExport puts the sections in order.

export const code = (text: string): string => `\`${text}\``

// A table with a header row. Columns listed in `numeric` are right-aligned,
// so their values line up by the last digit.
export const table = (
	head: readonly string[],
	rows: readonly (readonly string[])[],
	numeric: readonly number[] = []
): string =>
	[
		`| ${head.join(' | ')} |`,
		`| ${head.map((_, i) => (numeric.includes(i) ? '---:' : '---')).join(' | ')} |`,
		...rows.map((row) => `| ${row.join(' | ')} |`),
	].join('\n')

// Sections and paragraphs, one blank line apart.
export const blocks = (...parts: readonly string[]): string =>
	parts.filter((p) => p !== '').join('\n\n')
