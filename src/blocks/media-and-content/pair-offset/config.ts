import type { Block } from 'payload'
import { storySourceField, themeField } from '@/blocks/shared/fields'
import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'
import { publicApprovedMediaWhere } from '@/fields/caseStudyScopedMedia'

/**
 * A large 5:4 image beside a narrower column holding a 3:2 image with caption
 * copy beneath it. The caption column splits into two equal rows so the copy
 * always starts at the section's vertical midpoint — the offset the block is
 * named for — and on large screens a trailing quarter column holds the caption
 * side off the page edge while the section itself runs to it.
 *
 * Self-contained by default (authors the body inline), so it can be dropped
 * into any collection's `blocks` field. On Work and Lab Pages the `source`
 * select can pull canonical story content instead.
 */
export const PairOffset: Block = {
  slug: 'splitImageOffset',
  admin: {
    group: BLOCK_GROUPS.mediaContent,
    images: blockThumbnail('media-and-content/pair-offset'),
  },
  // Per-parent table name: a static dbName would collapse every collection that
  // uses this block into one table whose FK points at the first parent only.
  dbName: ({ tableName }) => `${tableName}_split_offset`,
  interfaceName: 'PairOffsetBlock',
  labels: { singular: 'Pair offset', plural: 'Pair offsets' },
  fields: [
    storySourceField(),
    { name: 'heading', type: 'text' },
    {
      name: 'body',
      type: 'richText',
      admin: {
        description:
          'Shown when source is "Custom", or as a Work or Lab Page override for canonical content.',
      },
    },
    {
      name: 'largeMedia',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Cropped to 5:4.' },
      filterOptions: publicApprovedMediaWhere,
    },
    {
      name: 'smallMedia',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'Cropped to 3:2. Shown above the caption.' },
      filterOptions: publicApprovedMediaWhere,
    },
    {
      name: 'captionPosition',
      type: 'select',
      label: 'Layout',
      defaultValue: 'left',
      options: ['left', 'right'],
      admin: {
        description:
          'Place the small image and caption on the left or the right of the large image.',
      },
    },
    themeField(),
  ],
}
