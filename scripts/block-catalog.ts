/**
 * The blocks an editor can add, and the names their configs derive: shared by
 * `pnpm check:blocks` (scripts/check-blocks.ts), which holds the code to them,
 * and `pnpm blocks:thumbnails` (scripts/block-thumbnails.ts), which draws each
 * block's drawer thumbnail from its story.
 *
 * `kebab`: lowercase, `&` to `and`, other non-alphanumerics to `-` (`Forms &
 * CTAs` to `forms-and-ctas`).
 */
import type { Block } from 'payload'
import { labBlocks } from '@/blocks/surfaces/lab'
import {
  homeLayoutBlocks,
  pageLayoutBlocks,
  postLayoutBlocks,
  segmentPageBlocks,
} from '@/blocks/surfaces/pages'
import { sectionNestableBlocks } from '@/blocks/surfaces/run'
import { type CompositionSurface, SHELL_BLOCKS } from '@/blocks/surfaces/top-level'
import { workBlocks } from '@/blocks/surfaces/work'

export const SURFACE_BLOCKS: Record<CompositionSurface, Block[]> = {
  home: homeLayoutBlocks,
  lab: labBlocks,
  pages: pageLayoutBlocks,
  posts: postLayoutBlocks,
  segment: segmentPageBlocks,
  work: workBlocks,
}

const toWords = (slug: string) =>
  slug.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())

export const labelOf = (block: Block) =>
  typeof block.labels?.singular === 'string' ? block.labels.singular : toWords(block.slug)

export const groupOf = (block: Block) =>
  typeof block.admin?.group === 'string' ? block.admin.group : 'Ungrouped'

/** `Media and content` to `MediaAndContent`, `Forms & CTAs` to `FormsAndCTAs`. */
export const storySegment = (words: string) =>
  words
    .replace(/&/g, ' and ')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('')

export const expectedStoryTitle = (block: Block) =>
  `Blocks/${storySegment(groupOf(block))}/${storySegment(labelOf(block))}`

export const kebab = (words: string) =>
  words
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The block's folder under `src/blocks`, from its group and label: `media/statement`. */
export const blockFolder = (block: Block) => `${kebab(groupOf(block))}/${kebab(labelOf(block))}`

/** The blocks a surface's Section nests, or none for a Section-less surface. */
export const nestedBlocks = (blocks: Block[]): Block[] => {
  const section = blocks.find((block) => block.slug === 'section')
  const field = section?.fields.find((f) => 'name' in f && f.name === 'blocks')
  return field && field.type === 'blocks' ? field.blocks : []
}

/**
 * Blocks an editor can still add, keyed by expected story title: each
 * surface's Section and shells, what its Section nests, and on a Section-less
 * surface the run at its top level. Variants that share a label (Work and Lab
 * story sections, the two Standard headings) share one story.
 */
export const addableBlocks = (): Map<string, Block[]> => {
  const addable = new Map<string, Block[]>()
  const note = (block: Block) => {
    const title = expectedStoryTitle(block)
    const listed = addable.get(title) ?? []
    if (!listed.some((other) => other.slug === block.slug)) addable.set(title, [...listed, block])
  }
  const run = new Set(sectionNestableBlocks.map((block) => block.slug))
  for (const [surface, blocks] of Object.entries(SURFACE_BLOCKS) as [
    CompositionSurface,
    Block[],
  ][]) {
    const nested = nestedBlocks(blocks)
    for (const block of blocks) {
      const shellOrSection = block.slug === 'section' || SHELL_BLOCKS[surface].includes(block.slug)
      if (shellOrSection || (!nested.length && run.has(block.slug))) note(block)
    }
    for (const block of nested) note(block)
  }
  return addable
}
