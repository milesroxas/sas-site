/**
 * Block drift check (`pnpm check:blocks`, run by `pnpm lint`).
 *
 * The admin label and group on a block's config are its name everywhere
 * (docs/blocks-reorg-roadmap.md). This script fails when the code drifts
 * from them:
 *
 * 1. Every block an editor can still add (the Section-nestable run and each
 *    surface's shell blocks) has a Storybook story titled
 *    `Blocks/<Group>/<Label>`, both from its config.
 * 2. Every surface with a Section nests the whole shared run, so no surface
 *    quietly falls behind it. Known gaps are listed below with the step that
 *    closes them.
 * 3. Every shell block in `SHELL_BLOCKS` is offered by its surface, and each
 *    surface's top-level list is exactly Section, its shells and its
 *    `LEGACY_TOP_LEVEL` entries (a Section-less surface: the run, then its
 *    shells), so a retired block cannot quietly stay listed.
 * 4. Every key of `blockRevealVariants` is a block some surface offers.
 * 5. Every block config a surface reaches (found by its `slug: '<slug>'`
 *    literal, in exactly one file) lives in
 *    `src/blocks/<kebab(group)>/<kebab(label)>/`.
 * 6. Its config's `interfaceName` is `pascal(label)` + `Block`; the variant a
 *    surface offers is that or, on Lab and Work Pages, `Lab`/`Work` plus it.
 *    Sections are `<Surface>SectionBlock`.
 * 7. Its config is exported as `export const <pascal(label)>: Block`. A block a
 *    surface substitutes for a run block (`RUN_SUBSTITUTES`) carries the
 *    surface prefix: `WorkStandard`.
 * 8. A block's story file sits beside its config, in
 *    `src/blocks/<kebab(group)>/<kebab(label)>/`.
 * 9. Storybook's sidebar lists the `Blocks` groups in `BLOCK_GROUPS` order,
 *    the admin drawer's. `.storybook/preview.tsx` must spell the order out
 *    (Storybook reads `storySort` statically), so this keeps it honest.
 * 10. Every block file that places copy on `readingColumnClassName` carries a
 *    prose marker (`proseOpenerProps` or `prosePassageProps`, shared/grid.tsx),
 *    so a Prose heading binds to it in a Section when it should, and to
 *    nothing else.
 *
 * `kebab`: lowercase, `&` to `and`, other non-alphanumerics to `-` (`Forms &
 * CTAs` to `forms-and-ctas`). `pascal`: each word capitalized, an all-caps word
 * lowered after its first letter (`CTA band` to `CtaBand`, `YouTube` kept).
 *
 * Renderer coverage is checked by the type checker instead: each renderer's
 * map or switch is exhaustive over its surface's block union.
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Block } from 'payload'
import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockRevealVariants } from '@/blocks/shared/reveal-variants'
import { labBlocks } from '@/blocks/surfaces/lab'
import {
  homeLayoutBlocks,
  pageLayoutBlocks,
  postLayoutBlocks,
  segmentPageBlocks,
} from '@/blocks/surfaces/pages'
import { sectionNestableBlocks } from '@/blocks/surfaces/run'
import {
  type CompositionSurface,
  LEGACY_TOP_LEVEL,
  SHELL_BLOCKS,
} from '@/blocks/surfaces/top-level'
import { workBlocks } from '@/blocks/surfaces/work'

const SURFACE_BLOCKS: Record<CompositionSurface, Block[]> = {
  home: homeLayoutBlocks,
  lab: labBlocks,
  pages: pageLayoutBlocks,
  posts: postLayoutBlocks,
  segment: segmentPageBlocks,
  work: workBlocks,
}

/**
 * Run blocks a surface does not nest yet. Each entry is a gap to close, not
 * an exemption: delete it in the change that closes it.
 */
const KNOWN_RUN_GAPS: Partial<Record<CompositionSurface, readonly string[]>> = {}

/**
 * Run blocks a surface replaces with its own block under the same label, on
 * purpose: Work Pages offer the story-resolving `caseStudyTransition` as
 * their Standard heading (docs/blocks-reorg-roadmap.md, collection coverage).
 */
const RUN_SUBSTITUTES: Partial<Record<CompositionSurface, Record<string, string>>> = {
  work: { richTransition: 'caseStudyTransition' },
}

const toWords = (slug: string) =>
  slug.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())

const labelOf = (block: Block) =>
  typeof block.labels?.singular === 'string' ? block.labels.singular : toWords(block.slug)

/** `Media and content` to `MediaAndContent`, `Forms & CTAs` to `FormsAndCTAs`. */
const storySegment = (words: string) =>
  words
    .replace(/&/g, ' and ')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('')

const expectedStoryTitle = (block: Block) => {
  const group = typeof block.admin?.group === 'string' ? block.admin.group : 'Ungrouped'
  return `Blocks/${storySegment(group)}/${storySegment(labelOf(block))}`
}

const nestedBlocks = (blocks: Block[]): Block[] => {
  const section = blocks.find((block) => block.slug === 'section')
  const field = section?.fields.find((f) => 'name' in f && f.name === 'blocks')
  return field && field.type === 'blocks' ? field.blocks : []
}

/** Story title to the files (relative to `root`) that declare it. */
const storyTitles = (root: string): Map<string, string[]> => {
  const titles = new Map<string, string[]>()
  for (const entry of readdirSync(root, { recursive: true })) {
    const file = String(entry)
    if (!file.endsWith('.stories.tsx')) continue
    const source = readFileSync(path.join(root, file), 'utf8')
    for (const match of source.matchAll(/^\s*title:\s*'([^']+\/[^']+)'/gm)) {
      titles.set(match[1], [...(titles.get(match[1]) ?? []), file])
    }
  }
  return titles
}

const failures: string[] = []
const titles = storyTitles(path.resolve('src'))

// Blocks an editor can still add, keyed by expected story title. Variants that
// share a label (Work and Lab story sections, the two Standard headings) share
// one story.
const addable = new Map<string, string[]>()
/** Story title to a block it covers, whose group and label name its folder. */
const storyHome = new Map<string, Block>()
const note = (block: Block) => {
  const title = expectedStoryTitle(block)
  addable.set(title, [...new Set([...(addable.get(title) ?? []), block.slug])])
  storyHome.set(title, block)
}

for (const [surface, blocks] of Object.entries(SURFACE_BLOCKS) as [CompositionSurface, Block[]][]) {
  const offered = new Set(blocks.map((block) => block.slug))
  const nested = nestedBlocks(blocks)
  const nestedSlugs = new Set(nested.map((block) => block.slug))

  for (const shell of SHELL_BLOCKS[surface]) {
    if (!offered.has(shell)) {
      failures.push(`${surface}: shell block "${shell}" is not offered by the surface`)
    }
  }

  for (const block of blocks) {
    if (block.slug === 'section' || SHELL_BLOCKS[surface].includes(block.slug)) note(block)
  }

  const run = new Set(sectionNestableBlocks.map((block) => block.slug))
  const legacy = LEGACY_TOP_LEVEL[surface]
  const allowedTop = new Set([
    ...(nested.length ? ['section'] : [...run]),
    ...SHELL_BLOCKS[surface],
    ...(legacy === 'run' ? nested.map((block) => block.slug) : (legacy ?? [])),
  ])
  for (const slug of offered) {
    if (!allowedTop.has(slug)) {
      failures.push(
        `${surface}: "${slug}" is listed at the top level but is not Section, a shell or a LEGACY_TOP_LEVEL entry`,
      )
    }
  }
  if (Array.isArray(legacy)) {
    for (const slug of legacy) {
      if (!offered.has(slug))
        failures.push(`${surface}: LEGACY_TOP_LEVEL "${slug}" is no longer listed; remove it`)
    }
  }
  for (const block of nested) note(block)
  if (!nested.length) {
    // A Section-less surface offers the run directly at its top level.
    const run = new Set(sectionNestableBlocks.map((block) => block.slug))
    for (const block of blocks) if (run.has(block.slug)) note(block)
    continue
  }

  const gaps = KNOWN_RUN_GAPS[surface] ?? []
  const substitutes = RUN_SUBSTITUTES[surface] ?? {}
  for (const block of sectionNestableBlocks) {
    const missing = !nestedSlugs.has(substitutes[block.slug] ?? block.slug)
    if (missing && !gaps.includes(block.slug)) {
      failures.push(`${surface}: Section does not nest run block "${block.slug}"`)
    }
    if (!missing && gaps.includes(block.slug)) {
      failures.push(`${surface}: "${block.slug}" is nested now; remove it from KNOWN_RUN_GAPS`)
    }
  }
}

const allSlugs = new Set(
  Object.values(SURFACE_BLOCKS).flatMap((blocks) => [
    ...blocks.map((block) => block.slug),
    ...nestedBlocks(blocks).map((block) => block.slug),
  ]),
)
for (const slug of Object.keys(blockRevealVariants)) {
  if (!allSlugs.has(slug))
    failures.push(`blockRevealVariants: "${slug}" is not a block any surface offers`)
}

// Rules 5-7: each block's folder, interface and config export follow its
// label and group.
const kebab = (words: string) =>
  words
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** `Pair offset` to `PairOffset`, `CTA band` to `CtaBand`, `YouTube` kept. */
const pascal = (words: string) =>
  words
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ''))
    .filter(Boolean)
    .map((word) =>
      word === word.toUpperCase()
        ? word[0] + word.slice(1).toLowerCase()
        : word[0].toUpperCase() + word.slice(1),
    )
    .join('')

const groupOf = (block: Block) =>
  typeof block.admin?.group === 'string' ? block.admin.group : 'Ungrouped'

/** The prefix a surface's variants and its Section interface carry. */
const SURFACE_PREFIX: Record<CompositionSurface, string> = {
  home: 'Home',
  lab: 'Lab',
  pages: 'Page',
  posts: 'Page',
  segment: 'Segment',
  work: 'Work',
}
const VARIANT_SURFACES = new Set<CompositionSurface>(['lab', 'work'])

const blocksRoot = path.resolve('src/blocks')
const slugFiles = new Map<string, string[]>()
/** Every block source file except stories and tests, relative to src/blocks. */
const blockSources = new Map<string, string>()
for (const entry of readdirSync(blocksRoot, { recursive: true })) {
  const file = String(entry)
  if (!/\.tsx?$/.test(file) || /\.(stories|test)\.tsx?$/.test(file)) continue
  const source = readFileSync(path.join(blocksRoot, file), 'utf8')
  blockSources.set(file, source)
  for (const match of source.matchAll(/\bslug: '([^']+)'/g)) {
    slugFiles.set(match[1], [...new Set([...(slugFiles.get(match[1]) ?? []), file])])
  }
}

/** The `export const <Name>: Block = {` declaration whose body holds the slug. */
const configExport = (file: string, slug: string) => {
  const source = readFileSync(path.join(blocksRoot, file), 'utf8')
  const at = source.indexOf(`slug: '${slug}'`)
  const declarations = [...source.matchAll(/^export const (\w+): Block = \{/gm)]
  return declarations.filter((match) => (match.index ?? 0) < at).at(-1)?.[1]
}

const substituteSlugs = new Map<string, CompositionSurface>()
for (const [surface, map] of Object.entries(RUN_SUBSTITUTES) as [
  CompositionSurface,
  Record<string, string>,
][]) {
  for (const slug of Object.values(map)) substituteSlugs.set(slug, surface)
}

const checked = new Set<string>()
for (const [surface, blocks] of Object.entries(SURFACE_BLOCKS) as [CompositionSurface, Block[]][]) {
  for (const block of [...blocks, ...nestedBlocks(blocks)]) {
    const label = labelOf(block)
    const name = pascal(label)

    // Rule 6, per surface: the variant's interface.
    if (block.slug === 'section') {
      const expected = `${SURFACE_PREFIX[surface]}SectionBlock`
      if (block.interfaceName !== expected) {
        failures.push(
          `${surface}: Section interfaceName is "${block.interfaceName}", expected "${expected}"`,
        )
      }
    } else {
      const base = `${name}Block`
      const allowed = VARIANT_SURFACES.has(surface)
        ? [base, `${SURFACE_PREFIX[surface]}${base}`]
        : [base]
      if (!allowed.includes(block.interfaceName ?? '')) {
        failures.push(
          `${surface}: "${block.slug}" interfaceName is "${block.interfaceName}", expected ${allowed.map((value) => `"${value}"`).join(' or ')}`,
        )
      }
    }

    if (checked.has(block.slug)) continue
    checked.add(block.slug)

    // Rule 5: the config's folder.
    const files = slugFiles.get(block.slug) ?? []
    if (files.length !== 1) {
      failures.push(
        `"${block.slug}": expected one file under src/blocks declaring slug: '${block.slug}', found ${files.length ? files.join(', ') : 'none'}`,
      )
      continue
    }
    const [file] = files
    const folder = `${kebab(groupOf(block))}/${kebab(label)}`
    if (path.dirname(file) !== folder) {
      failures.push(
        `"${block.slug}": config is src/blocks/${file}, expected it under src/blocks/${folder}/`,
      )
    }

    // The Section is one factory, not an exported config.
    if (block.slug === 'section') continue

    // Rules 7 and 6: the exported config and its own interface.
    const substituteOn = substituteSlugs.get(block.slug)
    const expectedExport = substituteOn ? `${SURFACE_PREFIX[substituteOn]}${name}` : name
    const exported = configExport(file, block.slug)
    if (exported !== expectedExport) {
      failures.push(
        `"${block.slug}": config is exported as ${exported ? `"${exported}"` : 'no `export const <Name>: Block`'}, expected "export const ${expectedExport}: Block"`,
      )
      continue
    }
    const module = (await import(path.join(blocksRoot, file))) as Record<string, Block | undefined>
    const config = module[exported]
    if (config?.interfaceName !== `${name}Block`) {
      failures.push(
        `"${block.slug}": ${exported}.interfaceName is "${config?.interfaceName}", expected "${name}Block"`,
      )
    }
  }
}

// Rules 1 and 8: every addable block has a story, beside its config.
for (const [title, slugs] of addable) {
  const files = titles.get(title)
  if (!files) {
    failures.push(`no story titled "${title}" (${slugs.join(', ')})`)
    continue
  }
  const home = storyHome.get(title)
  if (!home) continue
  const folder = `blocks/${kebab(groupOf(home))}/${kebab(labelOf(home))}`
  for (const file of files) {
    if (path.dirname(file) !== folder) {
      failures.push(`story "${title}" is src/${file}, expected it under src/${folder}/`)
    }
  }
}

// Rule 10: reading-column blocks say whether they open a passage or are one.
for (const [file, source] of blockSources) {
  if (!source.includes('readingColumnClassName')) continue
  if (/\b(proseOpenerProps|prosePassageProps)\b/.test(source)) continue
  failures.push(
    `src/blocks/${file} places copy on readingColumnClassName but carries neither proseOpenerProps nor prosePassageProps (src/blocks/shared/grid.tsx)`,
  )
}

// Rule 9: the sidebar's Blocks groups follow the drawer.
const preview = readFileSync(path.resolve('.storybook/preview.tsx'), 'utf8')
const sidebarGroups = [
  ...(preview.match(/'Blocks',\s*\[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g),
].map((match) => match[1])
const drawerGroups = [...new Set(Object.values(BLOCK_GROUPS))].map(storySegment)
if (sidebarGroups.slice(0, drawerGroups.length).join() !== drawerGroups.join()) {
  failures.push(
    `.storybook/preview.tsx storySort lists the Blocks groups as [${sidebarGroups.join(', ')}], expected them to start [${drawerGroups.join(', ')}] (BLOCK_GROUPS order)`,
  )
}

// Work lists its run twice (in its Section and, legacy, at the top level).
const problems = [...new Set(failures)]
if (problems.length) {
  console.error(`check:blocks found ${problems.length} problem(s):`)
  for (const failure of problems) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log(
  `check:blocks: ${addable.size} addable blocks, all storied and on the run; ${checked.size} configs named after their labels.`,
)
