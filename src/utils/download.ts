// Client-side file download for the export section. There's no backend, so
// the file is turned into a Blob URL and handed to a synthetic <a download>.

const MIME_TYPES: Record<string, string> = {
	json: 'application/json',
	css: 'text/css',
	md: 'text/markdown',
	zip: 'application/zip',
}

const mimeFor = (filename: string): string =>
	MIME_TYPES[filename.slice(filename.lastIndexOf('.') + 1)] ?? 'text/plain'

export const downloadFile = (
	filename: string,
	contents: string | Uint8Array<ArrayBuffer>
): void => {
	const url = URL.createObjectURL(
		new Blob([contents], { type: mimeFor(filename) })
	)
	const link = document.createElement('a')
	link.href = url
	link.download = filename
	document.body.appendChild(link)
	link.click()
	link.remove()
	// Revoking in the same tick can cancel the save while it's still starting.
	setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
