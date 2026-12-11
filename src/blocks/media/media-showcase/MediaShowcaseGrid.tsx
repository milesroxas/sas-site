import { BlockGrid } from '@/blocks/shared/grid'
import { captionClassName } from '@/blocks/shared/typography'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'
import type { Media as MediaDoc } from '@/payload-types'
import { cn } from '@/utilities/ui'

const ShowcaseFigure = ({
  className,
  item,
  reveal,
  showCaptions,
  showCredits,
}: {
  className?: string
  item: MediaDoc
  reveal: boolean
  showCaptions?: boolean | null
  showCredits?: boolean | null
}) => (
  <figure className={cn('snap-start', className)} data-reveal={reveal ? 'media' : undefined}>
    <Media resource={item} imgClassName="h-auto w-full" />
    {showCaptions && item.caption && (
      <RichText
        className={cn('mt-3', captionClassName)}
        data={item.caption}
        enableGutter={false}
        enableProse={false}
      />
    )}
    {showCredits && item.credit && (
      <figcaption className={cn('mt-1', captionClassName)}>Credit: {item.credit}</figcaption>
    )}
  </figure>
)

type Props = {
  className?: string
  layout?: string | null
  media: MediaDoc[]
  reveal?: boolean
  showCaptions?: boolean | null
  showCredits?: boolean | null
}

/**
 * The showcase's media, as one cell of the block's `BlockGrid`. `grid` sets
 * the figures two to a row on page columns (a subgrid, four columns each);
 * every other stacked layout gives each figure the full eight. `horizontal`
 * is a snap rail, a shell of its own like Carousel, so it keeps its own
 * track and takes only the column gap token. `reveal` opts the figures into
 * the scroll-reveal choreography of the block's RevealSection.
 */
export function MediaShowcaseGrid({
  className,
  layout,
  media,
  reveal = false,
  showCaptions,
  showCredits,
}: Props) {
  const figures = (figureClassName?: string) =>
    media.map((item) => (
      <ShowcaseFigure
        className={figureClassName}
        item={item}
        key={item.id}
        reveal={reveal}
        showCaptions={showCaptions}
        showCredits={showCredits}
      />
    ))

  if (layout === 'horizontal') {
    return (
      <div
        className={cn(
          'grid snap-x auto-cols-[85%] grid-flow-col gap-x-grid-column overflow-x-auto',
          className,
        )}
      >
        {figures()}
      </div>
    )
  }
  return (
    <BlockGrid className={className} subgrid>
      {figures(layout === 'grid' ? 'md:col-span-4' : 'md:col-span-8')}
    </BlockGrid>
  )
}

/** Public-approved media documents from a block's media field, in order. */
export const publicApprovedMedia = (media: unknown[] | null | undefined): MediaDoc[] =>
  (media ?? []).filter(
    (item): item is MediaDoc =>
      typeof item === 'object' &&
      item !== null &&
      'usageStatus' in item &&
      (item as MediaDoc).usageStatus === 'public-approved',
  )
