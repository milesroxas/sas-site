import type { ReactNode } from 'react'
import { MediaShowcaseBlock } from '@/blocks/media/media-showcase/Component'
import { StorySection } from '@/blocks/narrative/story-section/StorySection'
import { renderContentBlock, sectionChildComponents } from '@/blocks/render/content-block-renderer'
import { StandardView, standardHeadingLevel } from '@/blocks/section-heading/standard/StandardView'
import { RevealSection } from '@/blocks/shared/RevealSection.client'
import {
  isStoryCopyBlock,
  resolveSectionHeaderCopy,
  resolveStoryBlockCopy,
  resolveStorySectionCopy,
} from '@/blocks/shared/story-copy'
import { type StoryOpener, sectionOpener } from '@/blocks/shared/story-headings'
import { SectionBand } from '@/blocks/structure/section/SectionBand'
import { StoryBeatsBlock } from '@/blocks/text/story-beats/Component'
import type {
  CaseStudy,
  WorkPage,
  WorkSectionBlock,
  WorkStandardBlock,
  WorkStorySectionBlock,
} from '@/payload-types'
import { isLegacyTopLevelBlock, renderLegacyTopLevelBlock } from './work-legacy-top-level'

/**
 * The shared run's components plus Story beats, the Text block only a story
 * surface offers (`blocks/text/story-beats/config.ts`). Every entry paints the band
 * and entrance it has on every other surface, the same map Lab Pages use.
 */
const workContentComponents = {
  ...sectionChildComponents,
  storyBeats: StoryBeatsBlock,
}

const StorySectionBlock = ({
  block,
  study,
}: {
  block: WorkStorySectionBlock
  study: CaseStudy
}) => <StorySection block={block} {...resolveStorySectionCopy(block, study)} />

/**
 * Transition band: no bottom padding, so it runs into the next block.
 *
 * An interstitial with a canonical source restates a story beat, so its
 * heading and body resolve like every heading-led block (`story-copy.ts`).
 */
const Transition = ({
  bare,
  block,
  study,
}: {
  bare?: boolean
  block: WorkStandardBlock
  study: CaseStudy
}) => {
  const copy = resolveStoryBlockCopy(block, study)
  return (
    <RevealSection bare={bare} className="pb-0 md:pb-0" theme={block.theme} variant="intro">
      {/* Always `bare` (the reveal band above paints the surface); `stacked`
          is the narrower question of whether a Section's stack sits under it. */}
      <StandardView
        bare
        stacked={bare}
        {...copy}
        headingLevel={standardHeadingLevel(copy.layout, copy.headingLevel)}
      />
    </RevealSection>
  )
}

/** A block a work Section can nest. */
type WorkSectionChildBlock = NonNullable<WorkSectionBlock['blocks']>[number]

type WorkLayoutBlock = NonNullable<WorkPage['layout']>[number] | WorkSectionChildBlock

/** A work block the shared content renderer paints (`workContentComponents`). */
type WorkContentBlock = Extract<WorkLayoutBlock, { blockType: keyof typeof workContentComponents }>

const isWorkContentBlock = (block: WorkLayoutBlock): block is WorkContentBlock =>
  block.blockType in workContentComponents

/**
 * One work-page block. `bare` is set for blocks nested inside a Section
 * block: the block keeps its scroll entrance but skips its band, because the
 * Section's `SectionBand` painted it.
 *
 * The shared run goes through the shared renderer, exactly as on Lab Pages:
 * a story-capable block first takes its copy from the case study, then paints
 * the band and entrance it has everywhere else. Only Work's own blocks (Story
 * section, Media showcase, the Work Standard heading, Featured work) are
 * painted here.
 */
const renderWorkBlock = (
  block: WorkLayoutBlock,
  ctx: { bare?: boolean; opener?: StoryOpener | null; study: CaseStudy },
): ReactNode => {
  const { bare, opener = null, study } = ctx
  if (block.blockType === 'section') {
    // The Section owns the band; children render bare inside it with their
    // usual entrances. The band itself never animates: a second entrance on
    // the shell would double every child's motion. Its Prose header (or Prose
    // heading child) is the opener every Story beats child sets its beat
    // headings under.
    const children = block.blocks ?? []
    const childCtx = { ...ctx, bare: true, opener: sectionOpener(block, study) }
    return (
      <SectionBand
        customize={block.customize}
        header={resolveSectionHeaderCopy(block, study)}
        key={block.id}
        spacing={block.spacing}
        stack={block.stack}
        theme={block.theme}
      >
        {children.map((child) => renderWorkBlock(child, childCtx))}
      </SectionBand>
    )
  }
  // Transitional: flat pages keep their top-level band (work-legacy-top-level.tsx).
  if (!bare && isLegacyTopLevelBlock(block)) return renderLegacyTopLevelBlock(block, study)
  if (isWorkContentBlock(block)) {
    return renderContentBlock(
      isStoryCopyBlock(block) ? resolveStoryBlockCopy(block, study, opener) : block,
      block.id ?? block.blockType,
      Boolean(bare),
      workContentComponents,
    )
  }
  switch (block.blockType) {
    case 'caseStudyStorySection':
      return <StorySectionBlock block={block} key={block.id} study={study} />
    case 'caseStudyMediaShowcase':
      return <MediaShowcaseBlock block={block} key={block.id} />
    case 'caseStudyTransition':
      return <Transition bare={bare} block={block} key={block.id} study={study} />
    case 'featuredWork':
      // Work pages always close with this block from the Related Work tab.
      return null
    default:
      // Every block Work Pages offer is painted above: a block added to the
      // Work run without a renderer fails type-checking here instead of
      // rendering nothing.
      block satisfies never
      return null
  }
}

export const RenderWorkBlocks = async ({
  blocks,
  study,
}: {
  blocks: NonNullable<WorkPage['layout']>
  study: CaseStudy
}) => <>{blocks.map((block) => renderWorkBlock(block, { study }))}</>
