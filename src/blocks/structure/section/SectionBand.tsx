import type { ReactNode } from 'react'
import { type StandardFields, StandardView } from '@/blocks/section-heading/standard/StandardView'
import type { BandTheme } from '@/blocks/shared/band-theme'
import { Section, STACK_SPACING } from '@/blocks/shared/section'
import { hasRichTextContent } from '@/utilities/hasRichTextContent'
import { cn } from '@/utilities/ui'
import { resolveSectionSpacing, type SectionBlockSpacing, type SectionHeaderLayout } from './shared'

/** The Section's own header fields, as every parent's Section row stores them. */
export type SectionHeaderFields = Pick<
  StandardFields,
  'body' | 'eyebrow' | 'heading' | 'headingLevel'
> & {
  headerLayout?: SectionHeaderLayout | null
}

/**
 * The header over the Section's blocks: the Standard heading's view, so it
 * lays out, sizes and enters exactly like one, and renders `bare` and
 * `stacked` like any nested child. As the stack's first child, a Prose header
 * binds to a passage under it through the same `stack-binds-opener` rule.
 */
const SectionHeader = ({
  body,
  eyebrow,
  heading,
  headerLayout,
  headingLevel,
}: SectionHeaderFields) => {
  const hasBody = hasRichTextContent(body)
  if (!eyebrow && !heading && !hasBody) return null
  return (
    <StandardView
      bare
      stacked
      body={hasBody ? body : null}
      eyebrow={eyebrow}
      heading={heading}
      headingLevel={headingLevel}
      layout={headerLayout ?? 'prose'}
    />
  )
}

/**
 * The band a Section block paints, shared by every renderer (Pages/Home,
 * work, lab) so the editor's choices resolve to surfaces and rhythm in one
 * place. Children are the section's nested blocks, each rendered `bare` by
 * its renderer: the band and its internal stack live here and nowhere else.
 *
 * `header` is the Section's own heading and body, painted above the
 * children as the first entry of the stack.
 *
 * `customize` off ignores any previously stored theme/spacing/stack:
 * unchecking the box must restore the defaults even though the hidden fields
 * keep their values.
 */
export const SectionBand = ({
  children,
  className,
  customize,
  header,
  spacing,
  stack,
  theme,
}: {
  children: ReactNode
  className?: string
  customize?: boolean | null
  /** The Section row itself works here: only its header fields are read. */
  header?: SectionHeaderFields
  spacing?: SectionBlockSpacing | null
  stack?: SectionBlockSpacing | null
  theme?: BandTheme | null
}) => {
  const stackStep = resolveSectionSpacing(customize, stack)
  return (
    <Section
      className={cn(
        STACK_SPACING[stackStep],
        // The one exception to the stack: a Prose section heading binds to the
        // passage it opens (`stack-binds-opener` in globals.css). Not under
        // `none`, where the editor asked for blocks that sit flush.
        stackStep !== 'none' && 'stack-binds-opener',
        className,
      )}
      spacing={resolveSectionSpacing(customize, spacing)}
      theme={customize ? theme : null}
    >
      {header ? <SectionHeader {...header} /> : null}
      {children}
    </Section>
  )
}
