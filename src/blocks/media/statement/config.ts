import type { Block } from 'payload'
import { themeField } from '@/blocks/shared/fields'

import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'
import { publicApprovedMediaWhere } from '@/fields/caseStudyScopedMedia'
import { featureSourceField } from '../../shared/feature-fields'

export const Statement: Block = {
  slug: 'featureImageStatement',
  admin: { group: BLOCK_GROUPS.media, images: blockThumbnail('media/statement') },
  // Per-parent table name: a static dbName would collapse every collection that
  // uses this block into one table whose FK points at the first parent only.
  dbName: ({ tableName }) => `${tableName}_image_statement`,
  interfaceName: 'StatementBlock',
  labels: { singular: 'Statement', plural: 'Statements' },
  fields: [
    {
      name: 'media',
      type: 'upload',
      relationTo: 'media',
      required: true,
      filterOptions: publicApprovedMediaWhere,
    },
    featureSourceField(),
    {
      name: 'caption',
      type: 'richText',
      admin: {
        description: 'Large statement set beneath the image. Leave empty to pull the source.',
      },
    },
    {
      name: 'textPosition',
      type: 'select',
      label: 'Layout',
      defaultValue: 'left',
      options: ['left', 'right'],
      admin: { description: 'Which edge the statement aligns to beneath the image.' },
    },
    {
      name: 'textSize',
      type: 'select',
      defaultValue: 'default',
      options: ['default', 'small'],
      /* Retired 2026-11-20: type size comes from the block's role
       (src/blocks/shared/typography.ts), never an editor control. Hidden and
       ignored by the renderer; the column stays until the next migration
       drops it. */
      admin: { hidden: true },
    },
    {
      name: 'imageWidth',
      type: 'select',
      defaultValue: 'contained',
      options: ['contained', 'full'],
      admin: {
        description: 'Contained keeps the image in the site container; full bleeds edge to edge.',
      },
    },
    {
      name: 'aspectRatio',
      type: 'select',
      defaultValue: 'responsive',
      options: [
        { label: 'Responsive (3:2, 21:9 from md)', value: 'responsive' },
        { label: '16:9', value: '16-9' },
        { label: '3:2', value: '3-2' },
        { label: '21:9', value: '21-9' },
      ],
      admin: {
        description:
          'Crop for the image, at both widths. Responsive keeps the taller small-screen crop that widens to 21:9 from md up.',
      },
    },
    themeField(),
  ],
}
