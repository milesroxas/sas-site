import type { HTMLAttributes } from 'react'
import { cn } from '@/utilities/ui'

/**
 * The composition grid: the single horizontal-layout truth for the reorganized
 * blocks (docs/block-grid-roadmap.md).
 *
 * Eight equal columns from `md`, one column below. Two gap tokens
 * (globals.css): `--spacing-grid-column` between columns (fluid, up to the
 * page gutter) and `--spacing-grid` between rows, which also spaces the
 * stacked cells below `md`. The column gap is layered on as a longhand
 * (`gap-x-grid-column` after `gap-grid`), so a caller's `gap-y-*` still
 * overrides only the rows. Blocks place children with plain `md:col-start-*` and
 * `md:col-span-*` utilities and never restate the track list, the gap, or the
 * mount breakpoint. Widths come from spanning columns, not `max-w-*`; offsets
 * come from starting columns, not spacer cells or padding.
 *
 * `subgrid` is for a cell that holds a run of its own cells (a list of
 * insights beside a heading): the cell adopts the columns it spans from the
 * parent grid, so its children place on the same tracks with the same gap
 * and nothing is restated. Below `md` it stacks like any other grid. A second
 * eight-column grid inside a cell is never right: its columns would not line
 * up with the page's.
 *
 * A subgrid may itself hold a subgrid when a cell of the run is a row of
 * lanes on page columns (an Insight list ledger row: `li` inside the `ol`).
 * Both adopt the page tracks, so nothing is restated at any depth.
 *
 * The grid sits inside the page column (`container`), so column 1 starts at
 * the page gutter. Vertical rhythm inside a cell stays with `text-stack`;
 * rhythm between cells is the grid's row gap.
 */
export const BlockGrid = ({
  as: Tag = 'div',
  className,
  subgrid = false,
  ...props
}: HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'li' | 'ol' | 'ul'
  subgrid?: boolean
}) => (
  <Tag
    className={cn(
      'grid grid-cols-1 gap-grid gap-x-grid-column',
      subgrid ? 'md:grid-cols-subgrid' : 'md:grid-cols-8',
      className,
    )}
    {...props}
  />
)

/**
 * The reading column: where running copy sits on the grid (Rich text, Story
 * beats, a Prose Standard heading, and what Rich text nests). Stated once so a
 * beat, a passage and its opener never step sideways between blocks.
 *
 * A fixed measure on a grid edge: the column starts on grid column 3 and may
 * run to column 8, capped at 624px (`max-w-reading`), the measure Linear's
 * documents use (decided 2026-12-11). Grid columns alone swung the measure
 * from 320px at 768 to 510px at 1920; the cap holds it at 624px wherever the
 * page has room. The one `max-w-*` on a grid cell the layout contract allows
 * (docs/block-grid-roadmap.md). The left edge never moves, so Code, figures
 * and Rich text's insights (which keep columns 3-6: a listing's measure is
 * its characters) still share it.
 */
export const readingColumnClassName = 'md:col-span-6 md:col-start-3 max-w-reading'

/**
 * Markers for the one exception to a Section's stack (`stack-binds-opener` in
 * globals.css): a Prose section heading (the opener) binds to the block under
 * it at two body lines instead of a full stack step, but only when that block
 * is a passage, copy on the reading column that the heading opens (Rich text,
 * Story beats). Any other block keeps the stack's gap: a Split, or a Poster
 * list off the column, has its own heading and is not part of the opener's
 * passage. A Poster list in its Prose layout is on the column, so it is one.
 *
 * Spread one on the block's `BlockGrid`. Every block that places copy on
 * `readingColumnClassName` carries one of the two; `pnpm check:blocks`
 * (rule 10) fails when a reading-column block carries neither.
 */
export const proseOpenerProps = { 'data-prose-opener': '' } as const
export const prosePassageProps = { 'data-prose-passage': '' } as const
