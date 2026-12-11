/**
 * Draw every addable block's admin drawer thumbnail from its Storybook story.
 *
 * One 3:2 picture per block (`blockThumbnail`, src/blocks/shared/thumbnail.ts),
 * written to `public/images/blocks/<folder>.webp`. The story is the first one
 * under the block's title (`Blocks/<Group>/<Label>`) unless `STORY_PICKS`
 * names a better one. The block renders on a desktop viewport with reduced
 * motion, so reveals sit in their final state; a block shorter than the frame
 * is centred in it, a taller one shows its top.
 *
 *   pnpm storybook                     (in another terminal)
 *   pnpm blocks:thumbnails
 *   pnpm blocks:thumbnails --base http://localhost:6016 --only media/statement
 *
 * Re-run for a block whose look changes, and for a new block before
 * `pnpm check:blocks` (rule 11) will pass.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium, type Page } from '@playwright/test'
import sharp from 'sharp'
import { blockThumbnail } from '@/blocks/shared/thumbnail'
import { addableBlocks, blockFolder } from './block-catalog'

const args = process.argv.slice(2)
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : null)
const base = option('--base') ?? 'http://localhost:6006'
const only = option('--only')

/** The viewport the block renders in: desktop layout, 3:2. */
const FRAME = { width: 1200, height: 800 }
/** The written picture: 3:2, sharp at 2x in the drawer's card. */
const THUMBNAIL = { width: 600, height: 400 }
/** Time for fonts, images and layout to settle after the story mounts. */
const SETTLE_MS = 1200

/**
 * A story that shows the block better than its title's first one, by story
 * id. Keyed by story title.
 */
const STORY_PICKS: Record<string, string> = {}

type StoryIndex = { entries: Record<string, { id: string; title: string; type: string }> }

const storiesByTitle = async () => {
  const response = await fetch(`${base}/index.json`).catch(() => null)
  if (!response?.ok) {
    throw new Error(`No Storybook at ${base}. Start it with \`pnpm storybook\`, or pass --base.`)
  }
  const index = (await response.json()) as StoryIndex
  const ids = new Map<string, string[]>()
  for (const entry of Object.values(index.entries)) {
    if (entry.type !== 'story') continue
    ids.set(entry.title, [...(ids.get(entry.title) ?? []), entry.id])
  }
  return ids
}

/**
 * The story's content box in page coordinates. Every rendered descendant
 * counts, so a block whose children overflow its root is still caught whole.
 */
const contentBox = (page: Page) =>
  page.evaluate(() => {
    let top = Number.POSITIVE_INFINITY
    let bottom = 0
    for (const element of document.querySelectorAll('#storybook-root *')) {
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height) continue
      top = Math.min(top, rect.top + window.scrollY)
      bottom = Math.max(bottom, rect.bottom + window.scrollY)
    }
    return { top, bottom }
  })

const capture = async (page: Page, storyId: string) => {
  await page.setViewportSize(FRAME)
  await page.goto(`${base}/iframe.html?viewMode=story&id=${storyId}`, { waitUntil: 'networkidle' })
  await page.waitForSelector('#storybook-root > *', { state: 'attached' })
  await page.waitForTimeout(SETTLE_MS)
  // The preview stamps `data-theme` late, and globals.css hides <html> until it
  // is set, so set it right before the capture.
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))

  const box = await contentBox(page)
  // A short block sits centred, with this much page above and below it.
  const margin = Math.max(0, (FRAME.height - (box.bottom - box.top)) / 2)
  // Pad the page when there is less room above the block than that.
  const lift = Math.max(0, margin - box.top)
  if (lift) await page.evaluate((px) => (document.body.style.paddingTop = `${px}px`), lift)

  // Grow the viewport to the page so a clip below the fold is painted too.
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.setViewportSize({ width: FRAME.width, height: Math.max(FRAME.height, pageHeight) })
  await page.waitForTimeout(300)
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
  const y = Math.min(box.top + lift - margin, Math.max(0, pageHeight - FRAME.height))
  return page.screenshot({ clip: { x: 0, y, ...FRAME }, type: 'png' })
}

async function main() {
  const stories = await storiesByTitle()
  const browser = await chromium.launch()
  const page = await browser.newPage({ deviceScaleFactor: 1, reducedMotion: 'reduce' })
  const missing: string[] = []
  try {
    for (const [title, blocks] of addableBlocks()) {
      const folder = blockFolder(blocks[0])
      if (only && only !== folder) continue
      const storyId = STORY_PICKS[title] ?? stories.get(title)?.[0]
      if (!storyId) {
        missing.push(title)
        continue
      }
      const png = await capture(page, storyId)
      const webp = await sharp(png)
        .resize(THUMBNAIL.width, THUMBNAIL.height, { fit: 'cover', position: 'top' })
        .webp({ quality: 78, effort: 6 })
        .toBuffer()
      const file = path.resolve('public', blockThumbnail(folder).thumbnail.url.slice(1))
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(file, webp)
      console.log(
        `wrote ${path.relative(process.cwd(), file)} from ${storyId} (${(webp.length / 1024).toFixed(0)} kB)`,
      )
    }
  } finally {
    await browser.close()
  }
  if (missing.length) {
    throw new Error(`No story for ${missing.join(', ')}: add one (pnpm check:blocks rule 1).`)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
