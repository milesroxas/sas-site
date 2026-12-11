import type { Block, Field } from 'payload'
import { featureSourceField } from '@/blocks/shared/feature-fields'
import { proseHeadingLevelField, themeField } from '@/blocks/shared/fields'
import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'
import type { StoryPresentationCollection } from '@/collections/story/canonical'
import { withStoryBeatSource } from '@/fields/storyBeatSource'
import {
  SECTION_CHILDREN_FIELD,
  SECTION_HEADER_LAYOUT_OPTIONS,
  SECTION_SPACING_OPTIONS,
} from './shared'

/**
 * The Section block: the structural wrapper editors add first in the
 * Composition tab, then fill with content blocks. The Section owns the band
 * (surface, band padding, and space between nested blocks) and its children
 * render bare, so the band is painted exactly once.
 *
 * One factory, one slug, one table shape across every collection; only the
 * nested block list and the interface name differ per parent (the same
 * pattern as `withStoryBeatSource`). Sections never nest inside Sections:
 * keep this block out of the `blocks` array passed in.
 *
 * The header (heading and body over the nested blocks) lives on the block
 * itself, so a Section no longer needs a Standard heading as its first child.
 * Both admin groups are `collapsible` rows, not named groups: they only fold
 * the form, and the fields stay flat on the row (`heading`, `body`, ...), the
 * same keys a Standard heading stores.
 *
 * The header is the standard way to open a Section (docs/blocks-reorg-roadmap.md).
 * On a surface that presents a story record (`story`: Lab and Work Pages) it
 * leads with the same story picker a Standard heading carries there, so a
 * header can print a section's or a beat's heading and body from the record;
 * written copy still wins (`resolveSectionHeaderCopy`, `story-copy.ts`).
 */
export const sectionBlock = ({
  blocks,
  interfaceName,
  story,
}: {
  blocks: Block[]
  interfaceName: string
  /** The story record this surface presents; adds the header's story picker. */
  story?: StoryPresentationCollection
}): Block => {
  const block = sectionBlockConfig({ blocks, interfaceName, storySource: Boolean(story) })
  return story ? withStoryBeatSource(block, interfaceName, story) : block
}

const sectionBlockConfig = ({
  blocks,
  interfaceName,
  storySource,
}: {
  blocks: Block[]
  interfaceName: string
  storySource: boolean
}): Block => ({
  slug: 'section',
  admin: { group: BLOCK_GROUPS.structure, images: blockThumbnail('structure/section') },
  // Per-parent table name: a static dbName would collapse every collection that
  // uses this block into one table whose FK points at the first parent only.
  dbName: ({ tableName }) => `${tableName}_section`,
  interfaceName,
  labels: { singular: 'Section', plural: 'Sections' },
  fields: [
    {
      type: 'collapsible',
      label: 'Header',
      admin: {
        initCollapsed: false,
        description:
          'Eyebrow, heading and body over the blocks in this section. All optional; leave them empty for no header.',
      },
      fields: [
        ...(storySource ? [featureSourceField()] : ([] as Field[])),
        {
          type: 'row',
          fields: [
            {
              name: 'eyebrow',
              type: 'text',
              admin: { width: '33%', description: 'Optional short kicker above the heading.' },
            },
            { name: 'heading', type: 'text', admin: { width: '67%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'headerLayout',
              type: 'select',
              label: 'Layout',
              defaultValue: 'prose',
              options: [...SECTION_HEADER_LAYOUT_OPTIONS],
              admin: {
                width: '50%',
                description: 'How the header sits on the band.',
              },
            },
            proseHeadingLevelField({
              admin: {
                width: '50%',
                description:
                  'Outline level of the heading. Under Prose it also sets the type size, against the article body.',
              },
            }),
          ],
        },
        { name: 'body', type: 'richText' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Section settings',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'customize',
          type: 'checkbox',
          label: 'Customize section',
          defaultValue: false,
          admin: {
            description:
              'Override the surface, band padding, and space between blocks. Off uses the page surface and default rhythm.',
          },
        },
        {
          type: 'row',
          fields: [
            themeField({
              admin: {
                width: '50%',
                condition: (_, siblingData) => Boolean(siblingData?.customize),
                description:
                  'The band this section paints. "Default" follows the visitor\'s light or dark preference; "Inverted" paints the opposite of it, to flip this section against its neighbours.',
              },
            }),
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'spacing',
              type: 'select',
              label: 'Band',
              defaultValue: 'default',
              options: [...SECTION_SPACING_OPTIONS],
              admin: {
                width: '50%',
                condition: (_, siblingData) => Boolean(siblingData?.customize),
                description:
                  'Top and bottom padding of the section. "None" is for a section whose content owns its shell.',
              },
            },
            {
              name: 'stack',
              type: 'select',
              label: 'Between blocks',
              defaultValue: 'default',
              options: [...SECTION_SPACING_OPTIONS],
              admin: {
                width: '50%',
                condition: (_, siblingData) => Boolean(siblingData?.customize),
                description:
                  'Space between nested blocks. Independent of Band. "None" sits them flush.',
              },
            },
          ],
        },
      ],
    },
    {
      name: SECTION_CHILDREN_FIELD,
      type: 'blocks',
      labels: { singular: 'Block', plural: 'Blocks' },
      blocks,
      admin: { initCollapsed: true },
    },
  ],
})
