import { test, expect, type Download, type Locator, type Page } from '@playwright/test'

// Matches playwright.config.ts, which reads the same override.
const BASE = `http://localhost:${process.env.E2E_PORT ?? 4321}`

// The page is one React island; interacting before it hydrates hits dead
// server HTML and the event is lost. The global bar only renders once the
// island is live (it portals in from a mount effect), so its Undo button
// doubles as the whole page's hydration marker.
const awaitHydrated = async (page: Page): Promise<void> => {
	await expect(
		page.locator('#app-bar').getByRole('button', { name: 'Undo' })
	).toBeAttached()
}

// Open one code file's preview in the export list ('CSS' or 'Style guide') and return its code.
const previewCode = async (page: Page, title: string) => {
	await awaitHydrated(page)
	await page.getByRole('button', { name: `Preview ${title}` }).click()
	const code = page.locator('#export pre code')
	await expect(code).toHaveClass(/language-/)
	return code
}

const readDownload = async (download: Download): Promise<Buffer> => {
	const chunks: Buffer[] = []
	for await (const chunk of await download.createReadStream()) {
		chunks.push(chunk as Buffer)
	}
	return Buffer.concat(chunks)
}

// Open one elevation mode's shadow palette ('Light' or 'Dark'): the
// swatches it floats over the preview.
const openShadowPalette = async (page: Page, mode: string): Promise<Locator> => {
	await page
		.locator('#foundations')
		.getByRole('group', { name: mode, exact: true })
		.getByRole('button', { name: new RegExp(`^${mode} shadow color `) })
		.click()
	return page.getByRole('group', { name: `${mode} shadow color from palette` })
}

test('one page carries every section', async ({ page }) => {
	await page.goto(BASE)
	await expect(page).toHaveTitle(/Design System Foundations/)
	await expect(
		page.getByRole('heading', { name: /Design System Foundations/i })
	).toBeVisible()
	for (const id of ['colors', 'type', 'space', 'foundations', 'export']) {
		await expect(page.locator(`#${id}`)).toBeAttached()
	}
	// The default scale renders its 10 shades (each swatch shows its hex).
	await expect(page.locator('.hex-code')).toHaveCount(10)
})

// Clipboard writes, recorded rather than read back: clipboard permissions are
// Chromium-only, and the thing under test is what the page hands over.
const recordClipboard = async (page: Page): Promise<() => Promise<string[]>> => {
	await page.addInitScript(() => {
		;(window as unknown as { copied: string[] }).copied = []
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: (text: string) => {
					;(window as unknown as { copied: string[] }).copied.push(text)
					return Promise.resolve()
				},
			},
		})
	})
	return () =>
		page.evaluate(() => (window as unknown as { copied: string[] }).copied)
}

test('a shade copies its hex without the leading hash', async ({ page }) => {
	const clipboard = await recordClipboard(page)
	await page.goto(BASE)
	await awaitHydrated(page)
	const swatch = page.locator('#colors button[aria-label^="Copy #"]').first()
	const hex = (await swatch.getAttribute('aria-label'))!.replace('Copy ', '')
	await swatch.click()
	await expect(swatch.getByText('Copied!')).toBeVisible()
	const copied = await clipboard()
	expect(copied).toEqual([hex.slice(1)])
	expect(copied[0]).not.toContain('#')
	// The swatch still shows the hex with its '#'.
	await expect(swatch.locator('.hex-code')).toHaveText(hex)
})

// The shade ramp has a ~649px floor (10 swatches at min-w-16), so it and the
// scale row only go single-line at lg; at sm they overflowed the page.
test("a scale's name and hex fields end on the same edge", async ({ page }) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const colors = page.locator('#colors')
	// The hex field was a fixed width beside the swatch and a fluid gap, so
	// it stopped 10px short of the name field above it.
	for (const width of [390, 1280]) {
		await page.setViewportSize({ width, height: 900 })
		const name = (await colors.getByLabel('Color name').first().boundingBox())!
		const hex = (await colors.getByLabel('Hex code').first().boundingBox())!
		expect(Math.abs(name.x + name.width - (hex.x + hex.width))).toBeLessThan(0.5)
	}
})

test('no horizontal scroll at any breakpoint', async ({ page }) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	for (const width of [390, 640, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 1000 })
		const overflow = await page.evaluate(
			() =>
				document.documentElement.scrollWidth -
				document.documentElement.clientWidth
		)
		expect(overflow, `horizontal overflow at ${width}px`).toBe(0)
	}
})

test('sticky nav jumps to sections without touching the hash', async ({
	page,
}) => {
	await page.goto(BASE)
	const nav = page.getByLabel('Tools')
	for (const [label, id] of [
		['Type scale', 'type'],
		['Space & grid', 'space'],
		['Details', 'foundations'],
		['Export', 'export'],
		['Color scales', 'colors'],
	] as const) {
		await nav.getByRole('link', { name: label }).click()
		await expect(page.locator(`#${id}`)).toBeInViewport()
	}
	// Jumps scroll via JS — the state-carrying hash stays untouched.
	expect(new URL(page.url()).hash).toBe('')
	// Navigating is the nav's job alone; the bar holds tools, not jumps.
	await expect(
		page.locator('#app-bar').getByRole('button', { name: 'Export' })
	).toHaveCount(0)
})

test('the shared viewport control drives type, space, and grid', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	// The widths sit in the bar, labelled in place — no Settings menu.
	const screens = page
		.locator('#app-bar')
		.getByRole('group', { name: 'Screen widths' })
	await expect(screens.getByLabel('Mobile width')).toHaveValue('320')
	await screens.getByLabel('Desktop width').fill('1200')
	await expect(page.getByText('Desktop (1200px)')).toBeVisible()
	await expect(page.getByText('Grows to this by 1200px')).toBeVisible()
	// The export below re-renders live off the same state.
	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText(
		'--step-0: clamp(1rem, 0.9091rem + 0.4545vw, 1.25rem)'
	)
	await expect(code).toContainText(
		'--space-s: clamp(0.5rem, -0.0455rem + 2.7273vw, 2rem)'
	)
})

test('foundations previews every layer and offers every palette shade for shadows', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	// Scoped to the section — the export code block repeats these strings.
	const foundations = page.locator('#foundations')
	await expect(foundations.getByText('9999px')).toBeVisible()
	// Three border widths by default, each its own editable row.
	await expect(
		foundations.getByRole('textbox', { name: /^Width \d+ name$/ })
	).toHaveCount(3)
	// Each mode is one group in the card: its shadow color over its panel,
	// named once. (The pickers used to sit in the rail, apart from what
	// they colored.)
	const canvas = page.getByRole('region', { name: 'Elevation preview' })
	for (const mode of ['Light', 'Dark']) {
		const group = canvas.getByRole('group', { name: mode, exact: true })
		await expect(
			group.getByRole('button', { name: `${mode} shadow color #000000` })
		).toBeVisible()
		await expect(foundations.getByText(mode, { exact: true })).toHaveCount(1)
	}
	// Motion was dropped: no durations, no easing demos.
	await expect(foundations.getByText(/cubic-bezier/)).toHaveCount(0)
	// The swatches stay closed until asked for, one palette at a time, and
	// a pick closes them.
	const lightPalette = page.getByRole('group', { name: 'Light shadow color from palette' })
	await expect(lightPalette).toHaveCount(0)
	await openShadowPalette(page, 'Light')
	// The default palette's full ramp is offered, not just 500/900.
	await expect(lightPalette.getByRole('button')).toHaveCount(10)
	await lightPalette.getByLabel(/^blue-300,/).click()
	await expect(lightPalette).toHaveCount(0)
	const lightPick = canvas.getByRole('button', { name: 'Light shadow color blue-300' })
	await expect(lightPick).toBeVisible()
	const darkPalette = await openShadowPalette(page, 'Dark')
	await expect(lightPalette).toHaveCount(0)
	await darkPalette.getByLabel(/^blue-700,/).click()
	// Each color mode tints independently: the dark pick leaves the light one.
	await expect(canvas.getByRole('button', { name: 'Dark shadow color blue-700' })).toBeVisible()
	await expect(lightPick).toBeVisible()
	// Both tints reach the export: elevation-1 appears once in :root and once
	// in the dark block, and the two carry different rgb triples.
	const code = await (await previewCode(page, 'CSS')).innerText()
	const tints = [
		...code.matchAll(/--elevation-1: 0px 1px 2px 0px rgba\((\d+, \d+, \d+)/g),
	].map((m) => m[1])
	expect(tints).toHaveLength(2)
	expect(tints[0]).not.toBe(tints[1])
})

test('space sizes rename, resize, grow, and shrink in place', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const space = page.locator('#space')
	const preset = space.getByLabel('Space sizes Preset')
	await expect(preset).toHaveValue('T-shirt (3xs–3xl)')

	// The unit's own name heads the multiplier column and its field hint.
	await space.getByRole('textbox', { name: 'Size 4 name' }).fill('base')
	await expect(space.getByRole('columnheader', { name: '× base' })).toBeVisible()
	await expect(page.locator('#space-min-base-hint')).toContainText('The base size')
	await space.getByRole('spinbutton', { name: 'Size 9 multiplier' }).fill('8')
	await space.getByRole('button', { name: 'Add larger size' }).click()
	// ×2, the step between the last two, under the next T-shirt name.
	await expect(space.getByRole('textbox', { name: 'Size 10 name' })).toHaveValue('4xl')
	await space.getByRole('button', { name: 'Remove 3xs' }).click()
	await expect(preset).toHaveValue('')

	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('--space-base: clamp(0.5rem,')
	await expect(code).toContainText('--space-3xl: clamp(4rem,')
	await expect(code).toContainText('--space-4xl: clamp(8rem,')
	await expect(code).not.toContainText('--space-3xs:')
	await expect(page).toHaveURL(/space-sizes=2xs:0\.5,/)

	// A preset swaps the whole ladder.
	await preset.selectOption('Numbered (1–24)')
	await expect(space.getByRole('textbox', { name: 'Size 1 name' })).toHaveValue('1')
	await expect(code).toContainText('--space-4: clamp(0.5rem,')
})

test('a size name already in use is refused, and the field says why', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const name = page.locator('#space').getByRole('textbox', { name: 'Size 4 name' })
	await name.fill('m')
	await expect(name).toHaveAttribute('aria-invalid', 'true')
	await expect(page.getByText('m is already used')).toBeVisible()
	// Nothing changed underneath, and leaving the field puts its name back.
	await expect(page).toHaveURL(/\/$/)
	await name.press('Tab')
	await expect(name).toHaveValue('s')
	await expect(page.getByText('m is already used')).toHaveCount(0)
})

test('one-up pairs are a toggle, and your own pairs add, follow, and go', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const space = page.locator('#space')
	await space
		.getByRole('checkbox', { name: 'Pair each size with the next one up' })
		.uncheck()
	await expect(space.getByText(/^No pairs yet/)).toBeVisible()

	await space.getByLabel('From', { exact: true }).selectOption('s')
	await space.getByLabel('To', { exact: true }).selectOption('l')
	const add = space.getByRole('button', { name: 'Add pair' })
	await add.click()
	// The same pair can't go in twice, and the button says why.
	await expect(add).toBeDisabled()
	await expect(space.getByText('s → l is already a pair')).toBeVisible()

	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('--space-s-l: clamp(0.5rem,')
	await expect(code).not.toContainText('--space-s-m:')
	await expect(page).toHaveURL(/one-up-pairs=off&pairs=s:l$/)

	// A pair follows its size's new name, and its × removes it.
	await space.getByRole('textbox', { name: 'Size 4 name' }).fill('base')
	await expect(code).toContainText('--space-base-l: clamp(0.5rem,')
	await space.getByRole('button', { name: 'Remove pair base → l' }).click()
	await expect(code).not.toContainText('--space-base-l')
})

test("a size can't take a pair's name", async ({ page }) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	// Both would be --space-s-m.
	const xl = page.locator('#space').getByRole('textbox', { name: 'Size 7 name' })
	await xl.fill('s-m')
	await expect(xl).toHaveAttribute('aria-invalid', 'true')
	await expect(page.getByText("s-m is a pair's name")).toBeVisible()
})

test('radii and border widths are ladders too', async ({ page }) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const foundations = page.locator('#foundations')
	await foundations.getByRole('button', { name: 'Add smaller radius' }).click()
	await foundations.getByRole('button', { name: 'Add larger radius' }).click()
	// none and full stay fixed at the ends, and their names stay theirs.
	const first = foundations.getByRole('textbox', { name: 'Radius 1 name' })
	await expect(first).toHaveValue('2xs')
	await first.fill('full')
	await expect(page.getByText('full is always included')).toBeVisible()
	await first.press('Tab')
	await foundations.getByRole('button', { name: 'Add larger width' }).click()
	await expect(
		foundations.getByRole('textbox', { name: /^Width \d+ name$/ })
	).toHaveCount(4)

	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('--radius-none: 0px;')
	// Material 3's corners on a 4px base, one step past each end.
	await expect(code).toContainText('--radius-2xs: 2px;')
	await expect(code).toContainText('--radius-2xl: 48px;')
	await expect(code).toContainText('--radius-full: 9999px;')
	await expect(code).toContainText('--border-xl: 8px;')
})

test('each detail is optional, and one that is off leaves every export', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const details = page.locator('#foundations')
	await details.getByRole('checkbox', { name: 'Include elevation' }).uncheck()
	await expect(page.getByRole('region', { name: 'Elevation preview' })).toHaveCount(0)
	await expect(details.getByText('Left out of the CSS')).toBeVisible()
	await expect(page).toHaveURL(/#v=3&details=radii,borders$/)
	// No shadows to paste into Figma, and none in the CSS.
	await expect(page.getByRole('button', { name: 'Copy shadows' })).toHaveCount(0)
	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('/* ===== Details ===== */')
	await expect(code).not.toContainText('--elevation-')

	// With every part off, Base has nothing left, so Figma gets two
	// collections and the CSS no Details block.
	await details.getByRole('checkbox', { name: 'Include corner radii' }).uncheck()
	await details.getByRole('checkbox', { name: 'Include border widths' }).uncheck()
	await expect(page).toHaveURL(/details=none$/)
	await expect(code).not.toContainText('Details')
	await expect(page.getByText(/^Two collections, one file per mode/)).toBeVisible()
	// The section's heading stays, so a part can come back.
	await expect(
		page.getByRole('heading', { level: 2, name: 'Details', exact: true })
	).toBeVisible()
	await details.getByRole('checkbox', { name: 'Include elevation' }).check()
	await expect(page.getByRole('region', { name: 'Elevation preview' })).toBeVisible()
})

test('number fields show their whole value', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 })
	await page.goto(BASE)
	await awaitHydrated(page)
	// "0.25" used to show as "0.2": the multiplier fields lost their room to
	// padding and the browser's spin buttons.
	const clipped = await page
		.locator('#space input[type="number"], #type input[type="number"]')
		.evaluateAll((inputs) =>
			(inputs as HTMLInputElement[])
				.filter((el) => el.scrollWidth > el.clientWidth)
				.map((el) => `${el.getAttribute('aria-label') ?? el.id} (${el.value})`)
		)
	expect(clipped).toEqual([])
})

test("a ladder can't be pushed past what makes sense", async ({ page }) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const foundations = page.locator('#foundations')
	// Halving the 1px border once gives a 0.5px hairline; halving again
	// would be a border too thin to draw, so the button stops there. (It
	// used to halve its way down to 0px.)
	const smaller = foundations.getByRole('button', { name: 'Add smaller width' })
	await smaller.click()
	await expect(foundations.getByText('0.5px', { exact: true })).toBeVisible()
	await expect(smaller).toBeDisabled()
	const hairline = foundations.getByRole('spinbutton', { name: 'Width 1 multiplier' })
	await hairline.fill('0.1')
	await expect(hairline).toHaveAttribute('aria-invalid', 'true')
	await expect(foundations.getByText('Under 0.5px')).toBeVisible()
	await hairline.press('Tab')
	await expect(hairline).toHaveValue('0.5')

	// A multiplier has to stay between its neighbours, and isn't taken
	// until it does.
	const space = page.locator('#space')
	const twoXs = space.getByRole('spinbutton', { name: 'Size 2 multiplier' })
	await twoXs.fill('0.2')
	await expect(space.getByText('Not larger than 3xs')).toBeVisible()
	await twoXs.fill('0.8')
	await expect(space.getByText('Not smaller than xs')).toBeVisible()
	await expect(page).not.toHaveURL(/space-sizes/)
	await twoXs.fill('0.6')
	await expect(twoXs).not.toHaveAttribute('aria-invalid', 'true')
	await expect(page).toHaveURL(/space-sizes=3xs:0\.25,2xs:0\.6,/)
})

test("each elevation mode draws on its own palette shades", async ({ page }) => {
	// A saturated brand color first, then a gray.
	await page.goto(`${BASE}/#v=3&colors=red:E11D48,stone:A8A29E`)
	await awaitHydrated(page)
	const canvas = page.getByRole('region', { name: 'Elevation preview' })
	const rgb = (hex: string) =>
		`rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
	const mode = (name: string) => canvas.getByRole('group', { name, exact: true })
	const panel = (name: string) =>
		mode(name).locator('div[style*="background-color"]').first()
	const card = (name: string) => panel(name).locator('div[style*="box-shadow"]').first()
	const BLACK = 'rgb(0, 0, 0)'
	const WHITE = 'rgb(255, 255, 255)'

	// Each mode starts on the most neutral scale, not the first: a red brand
	// drew red panels. Its cards sit a step lighter than its background.
	for (const [name, background, foreground] of [
		['Light', 'stone-100', 'stone-50'],
		['Dark', 'stone-900', 'stone-800'],
	]) {
		await expect(
			mode(name).getByRole('button', { name: `${name} background ${background}` })
		).toBeVisible()
		await expect(
			mode(name).getByRole('button', { name: `${name} foreground ${foreground}` })
		).toBeVisible()
	}
	await expect(page).not.toHaveURL(/elevation-/)
	// The cards' numbers take black or white, whichever reads.
	await expect(card('Light')).toHaveCSS('color', BLACK)
	await expect(card('Dark')).toHaveCSS('color', WHITE)

	// The cards are the foreground; the panel keeps the background.
	await mode('Light').getByRole('button', { name: /^Light foreground / }).click()
	const swatches = page.getByRole('group', { name: 'Light foreground from palette' })
	const red700 = (await swatches.getByLabel(/^red-700, /).getAttribute('aria-label'))!.split(
		', '
	)[1]
	await swatches.getByLabel(/^red-700, /).click()
	await expect(page).toHaveURL(/elevation-foreground=0-700,auto/)
	await expect(card('Light')).toHaveCSS('background-color', rgb(red700))
	await expect(card('Light')).toHaveCSS('color', WHITE)
	await expect(panel('Light')).not.toHaveCSS('background-color', rgb(red700))
	// Each mode is its own: the dark cards don't follow.
	await expect(card('Dark')).not.toHaveCSS('background-color', rgb(red700))

	// It's the palette's shade, not a copy: recolor the scale and the
	// preview follows.
	await page.getByLabel('Hex code').first().fill('#2E9E5B')
	await expect(card('Light')).not.toHaveCSS('background-color', rgb(red700))
})

test('the shadow color shows its current value and takes a typed hex', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const foundations = page.locator('#foundations')
	// Black, the default, isn't a palette shade: the button shows its hex.
	const palette = await openShadowPalette(page, 'Light')
	const picker = palette.getByLabel('Custom')
	const hex = palette.getByLabel('Light shadow color hex')
	await expect(hex).toHaveValue('#000000')

	// A typed custom color drives the picker, the button, and the export;
	// the palette stays open while it's typed.
	await hex.fill('3ADD8A')
	// WebKit keeps the case it was given; Chromium/Firefox lowercase it.
	await expect(picker).toHaveValue(/^#3add8a$/i)
	await expect(
		foundations.getByRole('button', { name: 'Light shadow color #3ADD8A' })
	).toBeVisible()
	await expect(await previewCode(page, 'CSS')).toContainText(
		'--elevation-1: 0px 1px 2px 0px rgba(58, 221, 138'
	)

	// A palette swatch shows up in the hex field too.
	await openShadowPalette(page, 'Light')
	const swatch = palette.getByLabel(/^blue-300,/)
	const swatchHex = (await swatch.getAttribute('aria-label'))!.split(', ')[1]
	await swatch.click()
	const button = foundations.getByRole('button', { name: 'Light shadow color blue-300' })
	await expect(button).toBeFocused()
	await button.press('Enter')
	await expect(hex).toHaveValue(swatchHex)
	await expect(picker).toHaveValue(new RegExp(`^${swatchHex}$`, 'i'))

	// By keyboard: it opens on the current pick, the arrows move, Esc
	// closes and hands focus back.
	await expect(swatch).toBeFocused()
	await page.keyboard.press('ArrowRight')
	await expect(palette.getByLabel(/^blue-400,/)).toBeFocused()
	await page.keyboard.press('Escape')
	await expect(palette).toHaveCount(0)
	await expect(button).toBeFocused()
})

test('a palette opens over the preview, not into it', async ({ page }) => {
	// A phone, where a mode's three colors wrap along their row.
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto(BASE)
	await awaitHydrated(page)
	const canvas = page.getByRole('region', { name: 'Elevation preview' })
	const lightPanel = canvas
		.getByRole('group', { name: 'Light', exact: true })
		.locator('div[style*="background-color"]')
		.first()
	// Where it sits on the page, whatever the scroll.
	const top = () =>
		lightPanel.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
	const before = await top()
	for (const name of ['Light background', 'Light foreground', 'Light shadow color']) {
		await canvas.getByRole('button', { name: new RegExp(`^${name} `) }).click()
		const swatches = page.getByRole('group', { name: `${name} from palette` })
		await expect(swatches).toBeVisible()
		// Nothing below moves to make room for it.
		// (Firefox's scroll offset rounds differently, by a hair.)
		expect(await top()).toBeCloseTo(before, 1)
		// And it's all on screen.
		const box = (await swatches.boundingBox())!
		expect(box.x, name).toBeGreaterThanOrEqual(0)
		expect(box.x + box.width, name).toBeLessThanOrEqual(390)
		// A press elsewhere closes it.
		await page.locator('#foundations').getByText(/^Five shadow levels/).click()
		await expect(swatches).toHaveCount(0)
	}
})

test('field hints get room to read, not one letter per line', async ({
	page,
}) => {
	// The no-overflow check can't see a field squeezed too NARROW — which is
	// what max-w-xs (resolved as an ~18px spacing step) did.
	await page.goto(BASE)
	await awaitHydrated(page)
	for (const id of ['space-min-base-hint', 'radius-base-hint', 'border-base-hint']) {
		const box = await page.locator(`#${id}`).boundingBox()
		expect(box?.width, id).toBeGreaterThan(150)
	}
})

test('controls and their preview sit side by side on a desktop screen', async ({
	page,
}) => {
	// Stacked full width, the type scale's fields and its preview were a
	// scroll apart. From lg they share a row; below it they stack.
	await page.setViewportSize({ width: 1280, height: 900 })
	await page.goto(BASE)
	await awaitHydrated(page)
	for (const [field, preview] of [
		['#min-size', 'Type scale preview'],
		['#space-min-base', 'Space scale preview'],
		['#radius-base', 'Corner radii preview'],
	]) {
		const controls = (await page.locator(field).boundingBox())!
		const canvas = (await page
			.getByRole('region', { name: preview })
			.boundingBox())!
		expect(canvas.x, `${preview} is beside its controls`).toBeGreaterThan(
			controls.x + controls.width
		)
		expect(canvas.y).toBeLessThan(controls.y + controls.height)
	}
	// The heading and intro head the rail, so the canvas starts level with
	// the heading instead of hanging below the copy.
	for (const [heading, preview] of [
		['Type scale', 'Type scale preview'],
		['Space & grid', 'Space scale preview'],
		['Details', 'Corner radii preview'],
	]) {
		const title = (await page
			.getByRole('heading', { level: 2, name: heading, exact: true })
			.boundingBox())!
		const canvas = (await page
			.getByRole('region', { name: preview })
			.boundingBox())!
		expect(Math.abs(canvas.y - title.y), `${preview} top`).toBeLessThan(12)
	}
	await page.setViewportSize({ width: 390, height: 900 })
	const controls = (await page.locator('#min-size').boundingBox())!
	const canvas = (await page
		.getByRole('region', { name: 'Type scale preview' })
		.boundingBox())!
	expect(canvas.y, 'stacked on a phone').toBeGreaterThan(controls.y)
})

test('previews draw in the site accent, whatever the palette', async ({
	page,
}) => {
	// A red first scale used to turn every preview red.
	await page.goto(`${BASE}/#v=3&colors=red:E11D48`)
	await awaitHydrated(page)
	// The sm radius (8px on the 4px base) — the only inline 8px radius. The
	// server writes the style without a space, and a re-render with one.
	const radius = page.locator(
		'#foundations span:is([style*="border-radius:8px"], [style*="border-radius: 8px"])'
	)
	await expect(radius).toHaveCSS('background-color', 'rgb(255, 218, 71)')
	// Yellow alone barely shows on the light canvas, so each shape is
	// outlined in the ink.
	await expect(radius).toHaveCSS('border-top-width', '1px')
	await expect(radius).not.toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
})

test('export section merges every layer into one CSS file', async ({
	page,
}) => {
	await page.goto(BASE)
	// No preview until asked for: the list is what you take away.
	await awaitHydrated(page)
	await expect(page.locator('#export pre')).toHaveCount(0)
	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('/* ===== Color ===== */')
	// The defaults: Material 3's 16px body (20px on desktop), an 8px space
	// unit on mobile (32px on desktop), and Material 3's corners.
	await expect(code).toContainText(
		'--step-0: clamp(1rem, 0.9286rem + 0.3571vw, 1.25rem)'
	)
	await expect(code).toContainText(
		'--space-s: clamp(0.5rem, 0.0714rem + 2.1429vw, 2rem)'
	)
	await expect(code).toContainText('--radius-md: 12px;')
	await expect(code).toContainText('--radius-xl: 28px;')
	await expect(code).toContainText('--border-s: 1px;')
	await expect(code).toContainText('--elevation-1:')
	await expect(code).not.toContainText('--ease-')
	await expect(code).not.toContainText('--duration-')
})

const FIGMA_FILES = {
	Color: ['Light', 'Dark'],
	Responsive: ['Mobile', 'Desktop'],
	Base: ['Default'],
}

test('the export is a list of files, each with its own actions', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const section = page.locator('#export')
	// Figma: the variables say which collections and modes they hold.
	await expect(
		section.getByText(
			'Color (Light, Dark), Responsive (Mobile, Desktop), Base (Default)'
		)
	).toBeVisible()
	await expect(
		section.getByText(
			'Figma has no variables for elevation shadows.'
		)
	).toBeVisible()
	// Code: every file has Preview, Copy, and Download — no format picker.
	for (const [title, filename] of [
		['CSS', 'design-system.css'],
		['Style guide', 'design-system.md'],
	]) {
		await expect(section.getByRole('button', { name: `Preview ${title}` })).toBeVisible()
		await expect(section.getByRole('button', { name: `Copy ${title}` })).toBeVisible()
		await expect(
			section.getByRole('button', { name: `Download ${filename}` })
		).toBeVisible()
	}
	await expect(section.getByRole('radiogroup')).toHaveCount(0)
	// One select only: the CSS row's color values.
	await expect(section.getByRole('combobox')).toHaveCount(1)
	await expect(section.getByLabel('CSS color values')).toHaveValue('hex')
})

test('the Figma variables download as one zip with a folder per collection', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('button', { name: 'Download .zip' }).click(),
	])
	expect(download.suggestedFilename()).toBe('design-system-figma.zip')
	const bytes = await readDownload(download)
	expect(bytes.subarray(0, 4).toString('binary')).toBe('PK\x03\x04')
	// Stored uncompressed, so names and values are readable in the bytes.
	const text = bytes.toString('utf8')
	for (const [collection, modes] of Object.entries(FIGMA_FILES)) {
		for (const mode of modes) {
			expect(text).toContain(`${collection}/${collection}-${mode}.json`)
		}
	}
	// Values shaped for the importer: px, not rem.
	expect(text).toContain('"unit": "px"')
	expect(text).not.toContain('"unit": "rem"')
	expect(text).not.toContain('"$type": "duration"')
	expect(text).not.toContain('"$type": "shadow"')
})

test('the prefix reaches both the code and the Figma files', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	// The prefix is in the bar; the color values sit in the CSS row.
	await page
		.locator('#app-bar')
		.getByRole('textbox', { name: 'Variable prefix' })
		.fill('Brand Co')
	await page.getByLabel('CSS color values').selectOption('hsl')
	const code = await previewCode(page, 'CSS')
	await expect(code).toContainText('--brand-co-blue-500: hsla(')
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('button', { name: 'Download .zip' }).click(),
	])
	expect((await readDownload(download)).toString('utf8')).toContain(
		'"brand-co": {'
	)
	// The style guide names the same variables the CSS defines, every layer
	// of them.
	const guide = await previewCode(page, 'Style guide')
	await page.getByRole('button', { name: 'Show all' }).click()
	await expect(guide).toContainText('`--brand-co-blue-500`')
	await expect(guide).toContainText('`--brand-co-step-0`')
	await expect(guide).toContainText('padding: var(--brand-co-space-m);')
})

test('each code file copies and downloads under its real name', async ({
	page,
}) => {
	const clipboard = await recordClipboard(page)
	await page.goto(BASE)
	await awaitHydrated(page)
	for (const [title, filename, marker] of [
		['CSS', 'design-system.css', '@media (prefers-color-scheme: dark)'],
		['Style guide', 'design-system.md', '| Shade |'],
	]) {
		const [download] = await Promise.all([
			page.waitForEvent('download'),
			page.getByRole('button', { name: `Download ${filename}` }).click(),
		])
		expect(download.suggestedFilename()).toBe(filename)
		expect((await readDownload(download)).toString()).toContain(marker)
		await page.getByRole('button', { name: `Copy ${title}` }).click()
	}
	const copied = await clipboard()
	expect(copied).toHaveLength(2)
	expect(copied[0]).toContain('@media (prefers-color-scheme: dark)')
	// Tailwind was dropped from the exports.
	await expect(
		page.getByRole('button', { name: /Tailwind/ })
	).toHaveCount(0)
})

test('a preview starts short and opens in full', async ({ page }) => {
	await page.goto(BASE)
	await previewCode(page, 'CSS')
	const pre = page.locator('pre#preview-css')
	const toggle = page.getByRole('button', { name: /^Show all \d+ lines$/ })
	await expect(toggle).toHaveAttribute('aria-expanded', 'false')
	const short = (await pre.boundingBox())!.height
	await toggle.click()
	await expect(
		page.getByRole('button', { name: 'Show less' })
	).toHaveAttribute('aria-expanded', 'true')
	expect((await pre.boundingBox())!.height).toBeGreaterThan(short * 2)
})

test('legacy per-tool links redirect, keep their state, and unify the viewport', async ({
	page,
}) => {
	await page.goto(`${BASE}/type#t=320,1200,18,20,1.2,1.25,5,2`)
	// The stub replaces to /?go=type + hash; the island drops the query, loads
	// the old segment, and writes the link back out in format 3 — with the
	// defaults it was made under spelled out, so it still opens the same.
	await page.waitForURL(/\/#v=3&screens=320,1200&body=18,20&steps=5,2&/)
	await expect(page.locator('#type')).toBeInViewport()
	// The legacy segment's viewport anchors landed in the shared control…
	await expect(page.getByLabel('Desktop width')).toHaveValue('1200')
	// …and were stamped onto the space config too (one viewport everywhere).
	await expect(page.getByText('Grows to this by 1200px')).toBeVisible()
})

test('the link carries the variable prefix, so a reload keeps it', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const bar = page.locator('#app-bar')
	const prefix = bar.getByRole('textbox', { name: 'Variable prefix' })
	await prefix.fill('Brand Co')
	await expect(page).toHaveURL(/#v=3&prefix=brand-co$/)

	await page.reload()
	await awaitHydrated(page)
	await expect(prefix).toHaveValue('brand-co')
	await expect(await previewCode(page, 'CSS')).toContainText('--brand-co-blue-500')

	// It's part of the system now, so Undo takes it back too.
	await prefix.fill('brand-new')
	await bar.getByRole('button', { name: 'Undo' }).click()
	await expect(prefix).toHaveValue('brand-co')
})

test('a saved system offers to restore, from either save format', async ({
	context,
}) => {
	for (const [save, prefix] of [
		[{ 'designer-utils:system': 'v=2&colors=red:E11D48&prefix=brand' }, 'brand'],
		// One key per section, as the autosave wrote them before format 2.
		[{ 'color-scale-generator:palette': 'red:E11D48' }, ''],
	] as const) {
		const page = await context.newPage()
		await page.addInitScript((entries) => {
			localStorage.clear()
			for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v)
		}, save)
		await page.goto(BASE)
		await awaitHydrated(page)
		await page.getByRole('button', { name: 'Restore' }).click()
		await expect(page.getByLabel('Color name').first()).toHaveValue('red')
		await expect(
			page.locator('#app-bar').getByRole('textbox', { name: 'Variable prefix' })
		).toHaveValue(prefix)
		await page.close()
	}
})

test('the bar undoes and redoes edits, by button and by keyboard', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const bar = page.locator('#app-bar')
	const undo = bar.getByRole('button', { name: 'Undo' })
	const shades = page.locator('#colors .hex-code')
	await expect(undo).toBeDisabled()

	await page.getByRole('button', { name: 'Add a Color' }).click()
	await expect(shades).toHaveCount(20)
	await expect(bar.getByRole('status')).toHaveText('Saved')

	await undo.click()
	await expect(shades).toHaveCount(10)
	await expect(bar.getByRole('status')).toHaveText('Undone')
	await bar.getByRole('button', { name: 'Redo' }).click()
	await expect(shades).toHaveCount(20)

	// Ctrl+Z outside a text field is the page's undo.
	await page.keyboard.press('Control+z')
	await expect(shades).toHaveCount(10)
	await page.keyboard.press('Control+Shift+z')
	await expect(shades).toHaveCount(20)
})

test('removing a scale says so in the bar, and Undo brings it back', async ({
	page,
}) => {
	await page.goto(`${BASE}/#p=blue:5799DB,red:E11D48`)
	await awaitHydrated(page)
	const bar = page.locator('#app-bar')
	// Opening a shared link is the starting point, not a step to undo.
	await expect(bar.getByRole('button', { name: 'Undo' })).toBeDisabled()

	await page.getByRole('button', { name: 'Remove color' }).first().click()
	await expect(page.locator('#colors .hex-code')).toHaveCount(10)
	await expect(bar.getByRole('status')).toHaveText('Removed blue')
	await bar.getByRole('button', { name: 'Undo' }).click()
	await expect(page.locator('#colors .hex-code')).toHaveCount(20)
	await expect(page.getByLabel('Color name').first()).toHaveValue('blue')
})

test('vision simulation opens from the bar and shows a chip while on', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const bar = page.locator('#app-bar')
	await bar.getByRole('button', { name: 'Vision' }).click()
	const panel = page.getByRole('dialog', { name: 'Simulate color vision' })
	await expect(panel).toBeVisible()
	await panel.getByRole('button', { name: /Deuteranopia/ }).click()
	await expect(page.locator('body')).toHaveClass(/cvd-deuteranopia/)
	await page.keyboard.press('Escape')
	await expect(panel).toBeHidden()

	// The page is filtered; the bar never is.
	await expect(page.locator('main')).not.toHaveCSS('filter', 'none')
	await expect(bar).toHaveCSS('filter', 'none')

	const stop = bar.getByRole('button', { name: 'Stop simulating deuteranopia' })
	await stop.click()
	await expect(page.locator('body')).not.toHaveClass(/cvd-/)
	await expect(stop).toHaveCount(0)
})

test('Share copies the link that reopens this system', async ({ page }) => {
	const clipboard = await recordClipboard(page)
	await page.goto(`${BASE}/#p=red:E11D48`)
	await awaitHydrated(page)
	await page.locator('#app-bar').getByRole('button', { name: 'Share' }).click()
	await expect(page.getByText('Link copied!')).toBeVisible()
	expect(await clipboard()).toEqual([page.url()])
})

test('the bar fits the space the page keeps clear for it', async ({ page }) => {
	// Taller than the body's bottom padding, it would sit over the footer.
	await page.goto(BASE)
	await awaitHydrated(page)
	const bar = page.locator('#app-bar')
	await expect(bar.getByRole('button', { name: 'Undo' })).toBeVisible()
	// The fields wrap to rows of their own on narrow screens, and the padding
	// grows to match; from lg the whole bar is one row.
	for (const width of [390, 640, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 })
		const padding = await page.evaluate(() =>
			parseFloat(getComputedStyle(document.body).paddingBottom)
		)
		const box = (await bar.boundingBox())!
		expect(box.height, `bar height at ${width}px`).toBeLessThanOrEqual(padding)
		if (width >= 1024) {
			expect(box.height, `one row at ${width}px`).toBeLessThanOrEqual(64)
		}
	}
})

test('the footer copyright runs to the current year', async ({ page }) => {
	// The visitor's clock, not the build's: a static page built one year
	// still says the next once it comes, without a deploy.
	await page.clock.setFixedTime(new Date('2031-06-01T12:00:00'))
	await page.goto(BASE)
	await expect(page.locator('footer')).toContainText(
		'Copyright © 2024-2031 myol-creative.com | All rights reserved'
	)
})

test('the top nav and the bottom bar are one dark strip in both schemes', async ({
	page,
}) => {
	// The bar rode black-500, which flips, so dark mode turned it into a
	// cream strip; the nav now wears the same static surface.
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme })
		await page.goto(BASE)
		for (const strip of ['#app-bar', 'nav[aria-label="Tools"]']) {
			await expect(page.locator(strip)).toHaveCSS(
				'background-color',
				'rgb(6, 4, 4)'
			)
		}
	}
})

test('sections are numbered steps, in the nav and the headings alike', async ({
	page,
}) => {
	await page.goto(BASE)
	const nav = page.getByLabel('Tools')
	for (const [step, label] of [
		['1', 'Color scales'],
		['2', 'Type scale'],
		['3', 'Space & grid'],
		['4', 'Details'],
		['5', 'Export'],
	]) {
		await expect(nav.getByRole('link', { name: label })).toContainText(step)
		await expect(
			page.getByRole('heading', { level: 2, name: label, exact: true })
		).toContainText(step)
	}
})

test('step numbers sit in the middle of their circles', async ({ page }) => {
	// The digit's ink, not its line box: the font's ascent and descent sat
	// the digits 0.65–0.75px high, and the heading's tracking pushed them
	// right. Ink comes from the canvas's measure of the same font, placed
	// at the text's baseline.
	await page.goto(BASE)
	await page.evaluate(() => document.fonts.ready)
	const offsets = await page.evaluate(() =>
		[
			...document.querySelectorAll('nav[aria-label="Tools"] .step'),
			...document.querySelectorAll('h2 > span[aria-hidden="true"]'),
		].map((circle) => {
			const box = circle.getBoundingClientRect()
			const holder = circle.querySelector('.trim-to-caps') ?? circle
			const text = [...holder.childNodes].find((n) => n.nodeType === 3) as Text
			const range = document.createRange()
			range.selectNodeContents(text)
			const line = range.getBoundingClientRect()
			const style = getComputedStyle(holder)
			const ctx = document.createElement('canvas').getContext('2d')!
			ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
			const m = ctx.measureText(text.data.trim())
			const baseline = line.top + m.fontBoundingBoxAscent
			const inkMiddle = baseline + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2
			const inkCenter =
				line.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
			return {
				digit: text.data.trim(),
				dx: inkCenter - (box.left + box.right) / 2,
				dy: inkMiddle - (box.top + box.bottom) / 2,
			}
		})
	)
	expect(offsets).toHaveLength(10)
	for (const { digit, dx, dy } of offsets) {
		expect(Math.abs(dy), `${digit} vertically`).toBeLessThan(0.4)
		// A 1's ink leans left of its stem, which is what reads as centered.
		if (digit !== '1') expect(Math.abs(dx), `${digit} sideways`).toBeLessThan(0.4)
	}
})

test('the grid is drawn to scale: mobile narrower, with gutters', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 900 })
	await page.goto(BASE)
	await awaitHydrated(page)
	const canvas = page.getByRole('region', { name: 'Layout grid preview' })
	const [mobile, desktop] = await canvas
		.locator('figure > div')
		.evaluateAll((boxes) =>
			boxes.map((b) => ({
				width: b.getBoundingClientRect().width,
				// A column, then a gutter, alternate after the edge gutter.
				parts: b.children.length,
			}))
		)
	// 320px against a 1240px container: about a quarter the width.
	expect(mobile.width / desktop.width).toBeGreaterThan(0.2)
	expect(mobile.width / desktop.width).toBeLessThan(0.3)
	// 12 columns and 13 gutters (one at each edge, one between each pair).
	expect(desktop.parts).toBe(25)
	await expect(canvas.getByText('Gutter', { exact: true })).toBeVisible()
	await expect(canvas.getByText('12 × 68.67px · gutter 32px')).toBeVisible()
})

test("the grid and the screen widths refuse what can't be drawn", async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const space = page.locator('#space')
	const canvas = page.getByRole('region', { name: 'Layout grid preview' })

	// A container wider than the desktop screen is refused, and says why.
	const container = space.getByLabel('Max content width')
	await container.fill('1456')
	await expect(container).toHaveAttribute('aria-invalid', 'true')
	await expect(space.getByText('Wider than the desktop screen (1440px)')).toBeVisible()
	await expect(canvas.getByText('Desktop · 1240px')).toBeVisible()
	await expect(page).toHaveURL(/\/$/)
	// Leaving the field puts the last good width back.
	await container.press('Tab')
	await expect(container).toHaveValue('1240')
	await expect(space.getByText('Wider than the desktop screen')).toHaveCount(0)

	// Gutters that leave no room for the columns are refused too.
	const gutter = space.getByLabel('Gutter · mobile')
	await gutter.fill('30')
	await expect(space.getByText('No room for 12 columns on mobile (320px)')).toBeVisible()
	await gutter.press('Tab')
	await expect(gutter).toHaveValue('8')

	// In the bar, mobile can't be wider than desktop; the status line says
	// why, and the width isn't taken.
	const bar = page.locator('#app-bar')
	const mobile = bar.getByLabel('Mobile width')
	await mobile.fill('1500')
	await expect(mobile).toHaveAttribute('aria-invalid', 'true')
	await expect(bar.getByRole('status')).toHaveText(
		'Mobile has to be narrower than desktop (1440px)'
	)
	await expect(page.getByText('Mobile (320px)')).toBeVisible()
	await mobile.press('Tab')
	await expect(mobile).toHaveValue('320')
	await expect(bar.getByRole('status')).not.toContainText('narrower')
})

test('contrast results sit on the page, not in a scrolling box', async ({
	page,
}) => {
	await page.goto(BASE)
	await awaitHydrated(page)
	const scrollers = await page.locator('#colors').evaluate((section) =>
		[...section.querySelectorAll('*')].filter((el) => {
			const overflow = getComputedStyle(el).overflowY
			return (
				/(auto|scroll)/.test(overflow) && el.scrollHeight > el.clientHeight
			)
		}).length
	)
	expect(scrollers).toBe(0)
})
