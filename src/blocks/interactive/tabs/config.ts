import type { Block } from 'payload'
import { themeField } from '@/blocks/shared/fields'

import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'
import { publicApprovedMediaWhere } from '@/fields/caseStudyScopedMedia'
import { blockVisualSlotFields } from '@/fields/visual'
import { featureSourceField } from '../../shared/feature-fields'

export const Tabs: Block = {
  slug: 'featureTabs',
  admin: { group: BLOCK_GROUPS.interactive, images: blockThumbnail('interactive/tabs') },
  interfaceName: 'TabsBlock',
  labels: { singular: 'Tabs', plural: 'Tabs' },
  fields: [
    {
      name: 'tabs',
      type: 'array',
      required: true,
      minRows: 2,
      maxRows: 8,
      labels: { singular: 'Tab', plural: 'Tabs' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'title', type: 'text', label: 'Tab label', required: true },
        {
          name: 'heading',
          type: 'text',
          required: true,
          admin: { description: 'Lead statement for this tab.' },
        },
        featureSourceField(),
        {
          name: 'description',
          type: 'richText',
          admin: { description: 'Tab body copy. Leave empty to pull the source.' },
        },
        {
          name: 'subheading',
          type: 'text',
          label: 'List heading',
          defaultValue: 'Included',
        },
        {
          name: 'items',
          type: 'array',
          labels: { singular: 'Item', plural: 'Items' },
          fields: [{ name: 'text', type: 'text', required: true }],
        },
        // Each tab is its own visual slot (upload or Streak Field), the same
        // slot the heroes and media blocks carry.
        ...blockVisualSlotFields({
          name: 'media',
          type: 'upload',
          relationTo: 'media',
          filterOptions: publicApprovedMediaWhere,
        }),
        {
          name: 'caption',
          type: 'textarea',
          label: 'Media callout',
          admin: { description: 'Short note shown as a card over the media.' },
        },
      ],
    },
    {
      name: 'tabSize',
      type: 'select',
      label: 'Tab size',
      defaultValue: 'default',
      options: ['default', 'small'],
      admin: {
        description:
          'Default sets heading-sized tab labels that wrap onto a second row. Small steps them down one type size and keeps them on one row that pans sideways, for five or more tabs.',
      },
    },
    themeField(),
  ],
}
