import type { Block } from 'payload'

type BlockImages = NonNullable<NonNullable<Block['admin']>['images']>

/**
 * A block's picture in the admin block drawer, in place of Payload's
 * placeholder: `public/images/blocks/<folder>.webp`, where `folder` is the
 * block's folder under `src/blocks` (`media/statement`). The picture is a 3:2
 * capture of the block's first Storybook story, drawn by
 * `pnpm blocks:thumbnails` (scripts/block-thumbnails.ts); redraw it when the
 * block's look changes. `pnpm check:blocks` (rule 11) fails when an addable
 * block has no thumbnail, the wrong folder, or a missing file.
 *
 * The alt text is empty on purpose: the drawer prints the block's label right
 * under the picture, so the image is decorative.
 */
export const blockThumbnail = (folder: string) =>
  ({ thumbnail: { url: `/images/blocks/${folder}.webp`, alt: '' } }) satisfies BlockImages
