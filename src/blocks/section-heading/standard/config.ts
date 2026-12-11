import type { Block } from 'payload'
import { transitionFields } from '@/blocks/shared/fields'
import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'

/**
 * The Standard section heading every composition surface offers: eyebrow,
 * heading, and optional body on a themed band, arranged by `layout`.
 *
 * Self-contained (authors its copy inline), so it sits in the shared
 * Section-nestable run. Work Pages offer `caseStudyTransition` instead: the
 * same copy fields behind a canonical story picker, on a static table that is
 * live in production. Lab Pages keep this slug and put the same picker in
 * front of it (`labBlock` in `blocks/surfaces/lab.ts`).
 */
export const Standard: Block = {
  slug: 'richTransition',
  admin: { group: BLOCK_GROUPS.sectionHeading, images: blockThumbnail('section-heading/standard') },
  // Per-parent table name: a static dbName would collapse every collection that
  // uses this block into one table whose FK points at the first parent only.
  dbName: ({ tableName }) => `${tableName}_transition`,
  interfaceName: 'StandardBlock',
  labels: { singular: 'Standard', plural: 'Standard' },
  fields: [...transitionFields()],
}
