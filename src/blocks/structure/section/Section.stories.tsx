import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { SplitNarrowBlock } from '@/blocks/media-and-content/split-narrow/Component'
import { StackedBlock } from '@/blocks/media-and-content/stacked/Component'
import { StandardView } from '@/blocks/section-heading/standard/StandardView'
import { StoryBeatsBlock } from '@/blocks/text/story-beats/Component'
import { mediaFixture, paragraph, richText, text } from '../../fixtures'
import { SectionBand } from './SectionBand'

const body = richText(
  paragraph(
    text(
      'Suits & Sandals is a B2B branding agency for technical companies, specialized service providers, and expert-led firms with complex offerings.',
    ),
  ),
)

/**
 * Children of a Section always render `bare`: the band (surface + vertical
 * rhythm) is painted once by `SectionBand`, and the internal stack owns the
 * gap between blocks, exactly how the renderers compose nested blocks.
 */
const children = (
  <>
    <StackedBlock
      bare
      blockType="fullMedia"
      source="custom"
      eyebrow="Approach"
      heading="One band, many blocks"
      body={body}
      media={mediaFixture}
      width="contained"
      aspectRatio="16-9"
      contentPosition="left"
    />
    <SplitNarrowBlock
      bare
      blockType="splitContentNarrow"
      source="custom"
      eyebrow="About"
      heading="Nested beneath the same surface"
      body={body}
      media={mediaFixture}
      imagePosition="right"
    />
  </>
)

/**
 * The one exception to the stack: a Standard heading in the Prose layout
 * opens the passage under it, so the Section binds the two at two body lines
 * instead of a full stack step (`stack-binds-opener`, globals.css).
 */
const opensWithProseHeading = (
  <>
    <StandardView
      bare
      stacked
      body={body}
      eyebrow="Approach"
      heading="One band, many blocks"
      layout="prose"
    />
    <StoryBeatsBlock bare blockType="storyBeats" body={body} />
    <SplitNarrowBlock
      bare
      blockType="splitContentNarrow"
      source="custom"
      eyebrow="About"
      heading="Nested beneath the same surface"
      body={body}
      media={mediaFixture}
      imagePosition="right"
    />
  </>
)

/**
 * The binding is for a passage only (Rich text, Story beats). A block with
 * its own heading under a Prose opener keeps the stack's full step.
 */
const proseHeadingOverOwnHeading = (
  <>
    <StandardView
      bare
      stacked
      body={body}
      eyebrow="Approach"
      heading="One band, many blocks"
      layout="prose"
    />
    <SplitNarrowBlock
      bare
      blockType="splitContentNarrow"
      source="custom"
      eyebrow="About"
      heading="Nested beneath the same surface"
      body={body}
      media={mediaFixture}
      imagePosition="right"
    />
  </>
)

const meta = {
  title: 'Blocks/Structure/Section',
  component: SectionBand,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    children,
  },
} satisfies Meta<typeof SectionBand>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Neutral: Story = {
  args: { customize: true, theme: 'neutral' },
}

export const Brand: Story = {
  args: { customize: true, theme: 'brand' },
}

export const Inverted: Story = {
  args: { customize: true, theme: 'inverted' },
}

export const TightSpacing: Story = {
  args: { customize: true, spacing: 'tight' },
}

export const LooseSpacing: Story = {
  args: { customize: true, spacing: 'loose' },
}

export const TightStack: Story = {
  args: { customize: true, stack: 'tight' },
}

export const LooseStack: Story = {
  args: { customize: true, stack: 'loose' },
}

export const OpensWithProseHeading: Story = {
  args: { children: opensWithProseHeading },
}

export const ProseHeadingOverABlockWithItsOwnHeading: Story = {
  args: { children: proseHeadingOverOwnHeading },
}

/**
 * The Section's own header, no Standard heading child needed. Prose by
 * default, so it binds to the passage under it like a Prose heading child.
 */
export const WithProseHeader: Story = {
  args: {
    header: { body, heading: 'One band, many blocks', headerLayout: 'prose' },
    children: <StoryBeatsBlock bare blockType="storyBeats" body={body} />,
  },
}

export const WithCenteredHeader: Story = {
  args: {
    header: {
      body,
      eyebrow: 'Who we help',
      heading: 'Creative support for complex brands and the teams behind them.',
      headerLayout: 'centered',
    },
  },
}

export const WithStatementHeader: Story = {
  args: {
    header: { heading: 'From positioning to product story', headerLayout: 'statement' },
  },
}

export const WithLeftHeader: Story = {
  args: { header: { body, heading: 'One band, many blocks', headerLayout: 'left' } },
}

export const WithOffsetHeader: Story = {
  args: { header: { body, heading: 'One band, many blocks', headerLayout: 'offset' } },
}

/** A header may be a body alone: no empty heading element is printed. */
export const WithBodyOnlyHeader: Story = {
  args: { header: { body, headerLayout: 'centered' } },
}

/** Unchecking Customize must ignore whatever the hidden fields still store. */
export const CustomizeOffIgnoresStoredValues: Story = {
  args: { customize: false, theme: 'inverted', spacing: 'none', stack: 'none' },
}
