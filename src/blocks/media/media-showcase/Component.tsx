import { BlockGrid } from '@/blocks/shared/grid'
import { RevealSection } from '@/blocks/shared/RevealSection.client'
import { Container } from '@/components/Container'
import RichText from '@/components/RichText'
import type { WorkMediaShowcaseBlock } from '@/payload-types'
import { MediaShowcaseGrid, publicApprovedMedia } from './MediaShowcaseGrid'

/**
 * A Work Page shell: it sits at the top level, never in a Section, so its
 * heading opens its own band (`text-heading`, the opener role). Laid out like
 * the Standard heading's Left layout: heading columns 1-4, introduction 1-3,
 * then the media across all eight, on one `BlockGrid`.
 */
export const MediaShowcaseBlock = ({ block }: { block: WorkMediaShowcaseBlock }) => {
  const media = publicApprovedMedia(block.media)
  if (!media.length) return null
  return (
    <RevealSection spacing="loose" theme={block.theme} variant="underMedia">
      <Container>
        <BlockGrid>
          {block.heading && (
            <h2 className="text-heading md:col-span-4" data-reveal>
              {block.heading}
            </h2>
          )}
          {block.introduction && (
            <div className="md:col-span-3 md:col-start-1" data-reveal>
              <RichText
                className="text-body"
                data={block.introduction}
                enableGutter={false}
                enableProse={false}
              />
            </div>
          )}
          <MediaShowcaseGrid
            className="md:col-span-8"
            layout={block.layout}
            media={media}
            reveal
            showCaptions={block.showCaptions}
            showCredits={block.showCredits}
          />
        </BlockGrid>
      </Container>
    </RevealSection>
  )
}
