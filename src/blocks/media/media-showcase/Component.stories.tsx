import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { mediaFixture, paragraph, richText, text, videoFixture } from '@/blocks/fixtures'
import type { Media as MediaDoc, WorkMediaShowcaseBlock } from '@/payload-types'
import { MediaShowcaseBlock } from './Component'

const caption = (copy: string) => richText(paragraph(text(copy)))

const media: MediaDoc[] = [
  {
    ...mediaFixture,
    id: 1,
    credit: 'Studio still',
    caption: caption('Opening frame from the brand film.'),
  },
  {
    ...videoFixture,
    id: 2,
    credit: 'Motion study',
  },
  {
    ...mediaFixture,
    id: 3,
    credit: 'Photography by Jordan Avery',
    caption: caption('Detail of the interface in context.'),
  },
  {
    ...mediaFixture,
    id: 4,
    credit: 'Studio still',
    caption: caption('Wide lockup across the product surface.'),
  },
]

const block: WorkMediaShowcaseBlock = {
  blockType: 'caseStudyMediaShowcase',
  heading: 'Selected frames',
  media,
  layout: 'grid',
  theme: 'default',
  showCaptions: true,
  showCredits: true,
}

/** The block as the work and lab renderers draw it, with one field changed. */
const showcase = (overrides: Partial<WorkMediaShowcaseBlock> = {}) => ({
  args: { block: { ...block, ...overrides } },
})

const meta = {
  title: 'Blocks/Media/MediaShowcase',
  component: MediaShowcaseBlock,
  parameters: {
    layout: 'fullscreen',
  },
  args: { block },
} satisfies Meta<typeof MediaShowcaseBlock>

export default meta

type Story = StoryObj<typeof meta>

export const Grid: Story = {}

export const Horizontal: Story = showcase({ layout: 'horizontal' })

export const WithIntroduction: Story = showcase({
  introduction: caption('Frames from the launch film, the product surface and the campaign.'),
})

/**
 * `single`, `stacked`, `full-bleed`, and `comparison` are CMS options; only
 * `grid` and `horizontal` currently change the grid classes.
 */
export const Single: Story = showcase({ layout: 'single' })

export const Stacked: Story = showcase({ layout: 'stacked' })

export const FullBleed: Story = showcase({ layout: 'full-bleed' })

export const Comparison: Story = showcase({ layout: 'comparison' })

export const WithoutCaptions: Story = showcase({ showCaptions: false })

export const WithoutCredits: Story = showcase({ showCredits: false })

export const Inverted: Story = showcase({ theme: 'inverted' })

export const Brand: Story = showcase({ theme: 'brand' })
