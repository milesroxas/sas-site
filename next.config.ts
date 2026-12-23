import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import { withSentryConfig } from '@sentry/nextjs'
import { withBotId } from 'botid/next/config'
import type { NextConfig } from 'next'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

import { redirects } from './redirects'
import { isSentryProduction } from './sentry.shared'
import { getServerSideURL } from './src/utilities/getURL'

const deployUrl = getServerSideURL()

// PostHog ingestion is reverse-proxied through /ingest (see rewrites) so
// events survive ad blockers. EU cloud: set NEXT_PUBLIC_POSTHOG_HOST to
// https://eu.i.posthog.com and the assets host follows.
const posthogIngestHost = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com'
const posthogAssetsHost = posthogIngestHost.replace('.i.posthog.com', '-assets.i.posthog.com')

const nextConfig: NextConfig = {
  // Dev only: phones on the LAN load the dev server by IP. Without this,
  // Next 16 answers every /_next/* request from that origin with 403 (and
  // refuses the HMR socket), so the page renders but never hydrates and
  // nothing is tappable. Add the machine's current LAN IP here.
  allowedDevOrigins: ['192.168.1.169'],
  // Keep the ffmpeg binary out of the bundler — Next must load it from
  // node_modules at runtime (video poster extraction in Media hooks).
  // posthog-node is server-only; keep it out of the client graph.
  serverExternalPackages: ['ffmpeg-static', 'posthog-node'],
  // Vercel packs routes into as few functions as fit under the per-function
  // size cap, so anything traced into every route multiplies the function
  // count and the weight each cold start loads. Payload's config finder resolves
  // process.cwd() against an env var, which makes the tracer include the
  // whole project root in every Payload route, and its migration-dir finder
  // pulls src/migrations (100MB+ of drizzle JSON snapshots that only
  // migrate:create reads). Strip both, plus build-only trees.
  //
  // Turbopack applies these natively: keys are route pathnames with route
  // groups removed ('/api/**' is the Payload REST and GraphQL handlers),
  // '*' is every route, and includes are applied after excludes.
  outputFileTracingExcludes: {
    '*': [
      './src/migrations/**',
      './public/**',
      './docs/**',
      './scripts/**',
      './tests/**',
      './patches/**',
      './storybook-static/**',
      './ds-bundle/**',
      './playwright-report/**',
      './*.tsbuildinfo',
      './*.log',
      // The ffmpeg binary (~75MB on linux) is only spawned by the Media
      // video-poster hook, which runs on writes through the Payload API.
      // The package's index.js stays traced so the top-level import in
      // extractVideoFrame still resolves everywhere.
      './**/ffmpeg-static/ffmpeg',
    ],
  },
  outputFileTracingIncludes: {
    '/api/**': ['./node_modules/.pnpm/ffmpeg-static@*/node_modules/ffmpeg-static/ffmpeg'],
  },
  images: {
    // Dev fallback when NEXT_PUBLIC_MEDIA_URL is unset; production media
    // resolves to the R2 host below (see ImageMedia).
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      // Code-owned effect posters (src/features/immersive/visual/posters.ts),
      // one entry per effect `posterDirectory`; the `?v=` query keys the
      // transform to the look revision. A directory missing here ships a
      // poster the optimizer answers with 400, which is every touch device's
      // hero. The effect contract test holds the two lists together.
      {
        pathname: '/images/streak-field/**',
      },
      {
        pathname: '/images/light-leak/**',
      },
    ],
    // Media URLs carry `?<updatedAt>`, so a transform can live as long as the
    // object. Without this the optimizer inherits Payload's `max-age=0` and
    // re-transforms (and re-fetches from the origin function) every minute.
    minimumCacheTTL: 31536000,
    // 3840 only serves 4K monitors at 1x; every extra width is another
    // transform and cache entry per image.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2560],
    // ImageMedia defaults to 90; 75 is available for inline imagery.
    qualities: [75, 90],
    remotePatterns: [
      // Production media bucket — block fixtures (src/blocks/fixtures.ts) use
      // absolute URLs so the /demo playgrounds can render them via next/image.
      {
        hostname: 'media.suits-sandals.com',
        protocol: 'https',
      },
      ...[deployUrl].map((item) => {
        const url = new URL(item)

        return {
          hostname: url.hostname,
          protocol: url.protocol.replace(':', '') as 'http' | 'https',
        }
      }),
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  reactStrictMode: true,
  redirects,
  // Keep the preview deployment (preview.suits-sandals.com) out of search.
  // Vercel adds this header on its own *.vercel.app preview URLs, but not on
  // a custom domain. VERCEL_ENV, not NODE_ENV: preview builds run as
  // production. Preview's robots.txt also disallows everything
  // (next-sitemap.config.mjs); this covers crawlers that ignore it.
  headers: async () =>
    process.env.VERCEL_ENV === 'preview'
      ? [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }]
      : [],
  // Markdown alternates for agents: /posts/foo.md, and content negotiation
  // (Accept: text/markdown) on /posts/foo. Both resolve to the markdown route
  // handler at /md/posts/[slug].
  rewrites: async () => [
    {
      source: '/posts/:slug.md',
      destination: '/md/posts/:slug',
    },
    {
      source: '/posts/:slug',
      destination: '/md/posts/:slug',
      has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
    },
    // PostHog reverse proxy — first-party /ingest path evades ad blockers.
    // /static and /array must hit the assets origin; the catch-all is ingest.
    {
      source: '/ingest/static/:path*',
      destination: `${posthogAssetsHost}/static/:path*`,
    },
    {
      source: '/ingest/array/:path*',
      destination: `${posthogAssetsHost}/array/:path*`,
    },
    {
      source: '/ingest/:path*',
      destination: `${posthogIngestHost}/:path*`,
    },
    // Client proposals: a separate static Vercel project (app-tour-proposal)
    // that owns its password, noindex and sandbox headers. Nothing about a
    // proposal lives in this repo.
    {
      source: '/proposals/:path*',
      destination: 'https://app-tour-proposal.vercel.app/:path*',
    },
  ],
  // PostHog API paths require their trailing slashes preserved through the
  // /ingest proxy. Next still resolves page routes with or without a trailing
  // slash; this only drops the 308 normalization redirect.
  skipTrailingSlashRedirect: true,
  turbopack: {
    root: path.resolve(dirname),
  },
}

// withBotId appends the first-party rewrites the BotID challenge script loads
// through (so ad blockers cannot strip it) after the ones above.
const appConfig = withBotId(withPayload(nextConfig, { devBundleServerPackages: false }))

export default withSentryConfig(appConfig, {
  // Org and project come from SENTRY_ORG / SENTRY_PROJECT env vars; source map
  // upload needs SENTRY_AUTH_TOKEN as well and is skipped when absent.
  silent: !process.env.CI,

  // Upload a wider set of source maps for prettier stack traces (increases
  // build time, does not affect the served bundle).
  widenClientFileUpload: true,

  // Client sourcemaps are only for Sentry's eyes: remove them after upload.
  // Upload only from the production build; preview and local builds would
  // otherwise create releases and artifacts for deployments the SDK never
  // reports from (see sentry.shared.ts).
  sourcemaps: {
    disable: !isSentryProduction(process.env.VERCEL_ENV),
    deleteSourcemapsAfterUpload: true,
  },

  // Proxy browser events through /monitoring so ad blockers don't eat them.
  tunnelRoute: '/monitoring',

  webpack: {
    // Auto-instrument the Vercel cron in vercel.json (/api/payload-jobs/run)
    // as a Sentry Cron Monitor — missed or failing runs alert in Sentry.
    automaticVercelMonitors: true,

    // Strip Sentry debug logger statements from production bundles.
    treeshake: {
      removeDebugLogging: true,
    },
  },
})
