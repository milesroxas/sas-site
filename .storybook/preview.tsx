import { ConsentDialog, ConsentManagerProvider } from '@c15t/nextjs'
import { withThemeByDataAttribute } from '@storybook/addon-themes'
import type { Preview, ReactRenderer } from '@storybook/nextjs-vite'
import { CustomCursorProvider } from '@/features/cursor'

import '@/app/(frontend)/globals.css'
// Provides the Geist font variables that RootLayout normally sets via next/font.
import './fonts.css'

const preview: Preview = {
  decorators: [
    // Mirrors the app's theming: `data-theme` on <html> drives the dark
    // variant and the CSS variables in globals.css (see RootLayout).
    withThemeByDataAttribute<ReactRenderer>({
      themes: {
        light: 'light',
        dark: 'dark',
      },
      defaultTheme: 'light',
      attributeName: 'data-theme',
      parentSelector: 'html',
    }),
    // Mirrors the app's Providers: any story containing `cursorTarget(...)`
    // elements (hero FeaturedCard, carousels, …) gets the custom cursor.
    // The overlay is pointer-events-none and only materializes near targets,
    // so cursor-free stories are unaffected.
    (Story) => (
      <CustomCursorProvider>
        <Story />
      </CustomCursorProvider>
    ),
    // Mirrors the app's ConsentProvider for stories carrying a consent control
    // (the closing band's cookie settings trigger), which reads the manager
    // through context and throws without one. Offline, so no story reaches the
    // consent backend. The dialog comes along so the trigger can actually be
    // opened here; the banner does not, or every story would start behind it.
    (Story) => (
      <ConsentManagerProvider
        options={{ mode: 'offline', consentCategories: ['necessary', 'measurement', 'marketing'] }}
      >
        <ConsentDialog />
        <Story />
      </ConsentManagerProvider>
    ),
  ],
  parameters: {
    options: {
      // Blocks first, their groups in the admin drawer's order (BLOCK_GROUPS
      // in src/blocks/shared/groups.ts). Storybook reads this statically, so
      // it cannot import the groups: `pnpm check:blocks` fails when the two
      // drift. Blocks inside a group, and every other folder, sort by name.
      storySort: {
        method: 'alphabetical',
        order: [
          'Blocks',
          [
            'Structure',
            'Text',
            'Narrative',
            'SectionHeading',
            'Media',
            'MediaAndContent',
            'Statements',
            'Figures',
            'Interactive',
            'Lists',
            'FormsAndCTAs',
            'Shared',
          ],
          'Sections',
          'Heroes',
          'Features',
          'Immersive',
          'Components',
          'UI',
          '*',
        ],
      },
    },
    // The app uses the App Router; components calling next/navigation hooks
    // (e.g. useRouter in Card, FormBlock) need the app-router mock.
    nextjs: { appDirectory: true },
    // Backgrounds are owned by the theme switcher + `bg-background` on <body>.
    backgrounds: { disable: true },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // Show axe violations in the a11y panel without failing story renders.
      test: 'todo',
    },
  },
  tags: ['autodocs'],
}

export default preview
