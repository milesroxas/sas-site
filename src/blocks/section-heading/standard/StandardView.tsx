import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'
import type { ReactNode } from 'react'
import { Container } from '@/components/Container'
import RichText from '@/components/RichText'
import type { StandardBlock } from '@/payload-types'
import { cn } from '@/utilities/ui'
import { BlockGrid, proseOpenerProps, readingColumnClassName } from '../../shared/grid'
import { Section } from '../../shared/section'
import {
  eyebrowClassName,
  type ProseHeadingLevel,
  proseHeadingClassNames,
} from '../../shared/typography'

/**
 * Copy fields shared by the generic and case-study rich-transition blocks.
 * `blockType` differs per collection, so it is not part of this shape.
 *
 * Anchored on the generic block because it carries exactly these
 * presentational fields: the work-page variant adds a canonical-content picker
 * and relaxes `heading`, which its renderer resolves before it reaches this
 * component.
 */
export type StandardFields = Pick<
  StandardBlock,
  'body' | 'eyebrow' | 'headingLevel' | 'layout' | 'theme'
> & {
  /** Required on the Standard block; optional on a Section header, which may be a body alone. */
  heading?: string | null
}

type Layout = NonNullable<StandardFields['layout']>

/**
 * `stacked` is a render flag, not a CMS field: it says the block sits in a
 * Section block's stack, which owns the gap below it (see `Prose`).
 */
type LayoutProps = StandardFields & { stacked?: boolean }

/** The deck under every layout's heading: running copy, so `text-body`. */
const Body = ({ className, data }: { className?: string; data: DefaultTypedEditorState }) => (
  <div data-reveal>
    <RichText
      className={cn('text-body', className)}
      data={data}
      enableGutter={false}
      enableProse={false}
    />
  </div>
)

/**
 * The heading of every page-furniture layout: the layout picks the type role,
 * `headingLevel` picks the outline element (`h2` when unset). No heading, no
 * element: a Section header may be a body alone.
 */
const Heading = ({
  className,
  heading,
  headingLevel,
}: Pick<StandardFields, 'heading' | 'headingLevel'> & { className: string }) => {
  if (!heading) return null
  const Element = headingLevel || 'h2'
  return (
    <Element className={className} data-reveal data-reveal-group="heading">
      {heading}
    </Element>
  )
}

/**
 * The Standard heading block offers a heading level under Prose only; the
 * other layouts are page furniture and always print an `h2`. Its hidden field
 * can still hold a level set under Prose before the layout changed, so its
 * renderers drop the level here rather than print a stale one.
 */
export const standardHeadingLevel = (
  layout: StandardFields['layout'],
  headingLevel: StandardFields['headingLevel'],
): ProseHeadingLevel | null => (layout === 'prose' ? (headingLevel ?? null) : null)

/**
 * Offset: the heading cluster starts one column in (columns 2-5), with the
 * body on a narrower measure underneath (columns 2-4). The default
 * section-heading arrangement on the composition grid.
 */
const Offset = ({ body, eyebrow, heading, headingLevel }: StandardFields) => (
  <Container>
    <BlockGrid>
      <div className="text-stack md:col-span-4 md:col-start-2">
        {eyebrow ? (
          <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="text-heading" heading={heading} headingLevel={headingLevel} />
      </div>
      {body ? (
        <div className="md:col-span-3 md:col-start-2">
          <Body data={body} />
        </div>
      ) : null}
    </BlockGrid>
  </Container>
)

/**
 * Left: the same stack as Offset, flush with the page column. Heading cluster
 * in columns 1-4, body underneath in columns 1-3.
 */
const Left = ({ body, eyebrow, heading, headingLevel }: StandardFields) => (
  <Container>
    <BlockGrid>
      <div className="text-stack md:col-span-4">
        {eyebrow ? (
          <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="text-heading" heading={heading} headingLevel={headingLevel} />
      </div>
      {body ? (
        <div className="md:col-span-3">
          <Body data={body} />
        </div>
      ) : null}
    </BlockGrid>
  </Container>
)

/**
 * Centered: heading on a 768px measure over a 640px reading column, stacked
 * and centered on the band. Matches the Paper centered frame (1024px cluster,
 * body at `w-narrow`).
 */
const Centered = ({ body, eyebrow, heading, headingLevel }: StandardFields) => (
  <Container>
    <div className="text-stack mx-auto max-w-5xl text-center">
      {eyebrow ? (
        <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
          {eyebrow}
        </p>
      ) : null}
      <Heading
        className="text-heading mx-auto max-w-3xl"
        heading={heading}
        headingLevel={headingLevel}
      />
      {body ? <Body className="mx-auto max-w-160" data={body} /> : null}
    </div>
  </Container>
)

/** Split: heading cluster in columns 1-4, body across the gap in columns 6-8. */
const Split = ({ body, eyebrow, heading, headingLevel }: StandardFields) => (
  <Container>
    <BlockGrid>
      <div className="text-stack md:col-span-4">
        {eyebrow ? (
          <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="text-heading" heading={heading} headingLevel={headingLevel} />
      </div>
      {body ? (
        <div className="md:col-span-3 md:col-start-6">
          <Body data={body} />
        </div>
      ) : null}
    </BlockGrid>
  </Container>
)

/** Statement: display-sized heading, body as a short caption underneath. */
const Statement = ({ body, eyebrow, heading, headingLevel }: StandardFields) => (
  <Container>
    <div className="text-stack mx-auto max-w-5xl text-center">
      {eyebrow ? (
        <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="text-display" heading={heading} headingLevel={headingLevel} />
      {body ? <Body className="mx-auto max-w-xl" data={body} /> : null}
    </div>
  </Container>
)

/**
 * A prose opener binds to the passage it opens, so the gap below it is two
 * body lines (40px, 56px from `md`) rather than a full step of rhythm.
 *
 * Who sets it depends on what the block is standing in, because only one of
 * the two shells can state the gap honestly:
 *
 * - In a Section (`stacked`), the Section's stack owns every gap between its
 *   children and the block cannot see which step the editor chose, so the
 *   exception lives with the stack: `stack-binds-opener` in globals.css,
 *   applied by `SectionBand`, keyed on the `proseOpenerProps` marker below,
 *   and only when the block under it is a passage (`prosePassageProps`).
 *   The block adds nothing, or the two would stack up.
 * - In its own band, the gap below is the next band's top step. Nothing can
 *   restyle that block, so this one cancels the step it knows every text
 *   block carries (`normal`, SPACING_SCALE) and restates its own: padding
 *   first, then a negative margin of exactly the cancelled step.
 *
 * Both classes sit on the block's own root rather than the `Section`, because
 * a Prose heading in a Section renders `bare` and has no band to carry them.
 */
const proseBandBottomClassName = 'pb-10 -mb-16 md:pb-14 md:-mb-24'

/**
 * Prose: the whole cluster (eyebrow, heading, deck) on the reading column
 * (`readingColumnClassName`), so a Standard heading can open a passage of
 * beats without the copy stepping sideways between blocks. The heading takes
 * the shared prose ladder (`proseHeadingClassNames`), the same one a Story
 * beats heading uses.
 *
 * One cell, not two: `text-stack` owns eyebrow to heading to deck in the
 * heading's own em, which keeps the cluster proportional at every level. The
 * two-cell version took the grid's fixed 32px row gap between heading and
 * deck, which outgrew an h4 and crowded an h2.
 */
const Prose = ({ body, eyebrow, heading, headingLevel, stacked }: LayoutProps) => {
  const level = headingLevel || 'h2'
  const ProseHeading = level
  return (
    <Container className={stacked ? undefined : proseBandBottomClassName}>
      <BlockGrid {...proseOpenerProps}>
        <div className={cn('text-stack', readingColumnClassName)}>
          {eyebrow ? (
            <p className={eyebrowClassName} data-reveal data-reveal-group="heading">
              {eyebrow}
            </p>
          ) : null}
          {heading ? (
            <ProseHeading
              className={proseHeadingClassNames[level]}
              data-reveal
              data-reveal-group="heading"
            >
              {heading}
            </ProseHeading>
          ) : null}
          {body ? <Body data={body} /> : null}
        </div>
      </BlockGrid>
    </Container>
  )
}

const layouts: Record<Layout, (props: LayoutProps) => ReactNode> = {
  offset: Offset,
  left: Left,
  centered: Centered,
  split: Split,
  statement: Statement,
  prose: Prose,
}

/**
 * Presentational rich-transition: eyebrow, heading, and optional body on a
 * themed band, arranged by `layout`. Collection-agnostic: the generic Standard
 * block and the case-study variant share this shape.
 *
 * The band drops its bottom padding so the block runs straight into whatever
 * follows; only the top of the band carries rhythm.
 *
 * `bare` skips the `Section` wrapper for callers that supply their own shell
 * (the work-page renderer wraps blocks in a reveal band). The `data-reveal`
 * markers are inert unless such a shell animates them.
 *
 * Eyebrow and heading share a `data-reveal-group`, so the entrance is two
 * beats — the cluster, then the body — not three. An interstitial is one
 * thought arriving; staggering a kicker ahead of the heading it labels makes
 * the smallest element the loudest motion in the block and visibly detaches it
 * from that heading. Markers stay on the elements rather than a wrapper
 * because `text-stack` spaces the cluster through direct-child selectors.
 */
export const StandardView = ({
  bare = false,
  stacked = false,
  ...block
}: StandardFields & { bare?: boolean; stacked?: boolean }) => {
  const Layout = layouts[block.layout ?? 'centered']
  const inner = <Layout {...block} stacked={stacked} />
  if (bare) return inner
  return (
    <Section className="pb-0 md:pb-0" theme={block.theme}>
      {inner}
    </Section>
  )
}
