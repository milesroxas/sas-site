import type { Block } from 'payload'
import { storySectionFields } from '@/blocks/shared/fields'
import { BLOCK_GROUPS } from '@/blocks/shared/groups'
import { blockThumbnail } from '@/blocks/shared/thumbnail'

export const StorySection: Block = {
  slug: 'caseStudyStorySection',
  admin: { group: BLOCK_GROUPS.narrative, images: blockThumbnail('narrative/story-section') },
  dbName: 'wp_story',
  interfaceName: 'StorySectionBlock',
  labels: { singular: 'Story section', plural: 'Story sections' },
  fields: storySectionFields(),
}
