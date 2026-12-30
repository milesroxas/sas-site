import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { vercelPostgresAdapter } from '@payloadcms/db-vercel-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { s3Storage } from '@payloadcms/storage-s3'
import { buildConfig, type PayloadRequest } from 'payload'
import sharp from 'sharp'
import { defaultLexical } from '@/fields/defaultLexical'
import {
  AudienceIndex,
  ExpertiseIndex,
  InsightsIndex,
  LabIndex,
  WorksIndex,
} from './CollectionIndexes/config'
import { AskQuestions } from './collections/AskQuestions'
import { AssetLibraries } from './collections/AssetLibraries'
import { AudiencePages } from './collections/AudiencePages'
import { Audiences } from './collections/Audiences'
import { BlockedSenders } from './collections/BlockedSenders'
import { Capabilities } from './collections/Capabilities'
import { CaseStudies } from './collections/CaseStudies'
import { Categories } from './collections/Categories'
import { ContactPages } from './collections/ContactPages'
import { ExpertisePages } from './collections/ExpertisePages'
import { Industries } from './collections/Industries'
import { Inquiries } from './collections/Inquiries'
import { LabPages } from './collections/LabPages'
import { LabProjects } from './collections/LabProjects'
import { Media } from './collections/Media'
import { Newsletters } from './collections/Newsletters'
import { Organizations } from './collections/Organizations'
import { Pages } from './collections/Pages'
import { Platforms } from './collections/Platforms'
import { Posts } from './collections/Posts'
import { Projects } from './collections/Projects'
import { Resources } from './collections/Resources'
import { resourceDownloadHeaders } from './collections/Resources/hooks/attachmentDisposition'
import { Subscribers } from './collections/Subscribers'
import { Testimonials } from './collections/Testimonials'
import { Users } from './collections/Users'
import { WorkPages } from './collections/WorkPages'
import { agentMediaEndpoint } from './endpoints/agentMedia'
import { agentResourcesEndpoint } from './endpoints/agentResources'
import { askEndpoints } from './endpoints/ask'
import { geoEndpoint } from './endpoints/geo'
import { newsletterPublicEndpoints } from './endpoints/newsletter'
import { Footer } from './Footer/config'
import { askEmbeddingsTable } from './features/ask/schema'
import { Header } from './Header/config'
import { Home } from './Home/config'
import { askQuestionRetentionTask } from './jobs/askQuestionRetention'
import { newsletterSendTask } from './jobs/newsletterSend'
import { plugins } from './plugins'
import { getServerSideURL } from './utilities/getURL'
import { guardDbPool } from './utilities/guardDbPool'
import { R2_BUCKET, r2ClientConfig } from './utilities/r2'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      // The inbox count rides above the nav so an inquiry cannot be missed on
      // the way to anything else; the inbox itself is the first widget below.
      beforeNavLinks: ['@/collections/Inquiries/components/InboxNavBadge#InboxNavBadge'],
      // The `BeforeLogin` component renders a message that you see while logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeLogin: ['@/components/BeforeLogin'],
      graphics: {
        Icon: '@/components/AdminIcon#AdminIcon',
        Logo: '@/components/AdminLogo#AdminLogo',
      },
      providers: ['@/components/admin/BlocksDrawerTabs#BlocksDrawerTabs'],
    },
    // Payload's modular dashboard (https://payloadcms.com/docs/custom-components/dashboard).
    // The inbox and Ask share a row from a 900px dashboard up (see custom.scss)
    // and stack below it. A team member can rearrange or resize their own
    // copy; the layout here is the first visit and every "Reset layout".
    // Plugins append their widgets: posthog-insights adds site traffic.
    dashboard: {
      widgets: [
        {
          slug: 'inbox',
          Component: '@/collections/Inquiries/components/InquiriesDashboard#InquiriesDashboard',
          label: 'Inbox',
          minWidth: 'medium',
        },
        {
          slug: 'ask',
          Component: '@/collections/AskQuestions/components/AskDashboard#AskDashboard',
          label: 'Ask',
          minWidth: 'medium',
        },
      ],
      defaultLayout: [
        { widgetSlug: 'inbox', width: 'medium' },
        { widgetSlug: 'ask', width: 'medium' },
        { widgetSlug: 'collections', width: 'full' },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      icons: [
        { rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' },
        { rel: 'icon', sizes: '32x32', url: '/favicon.ico' },
      ],
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  email: resendAdapter({
    defaultFromAddress: process.env.RESEND_FROM_ADDRESS || 'noreply@example.com',
    defaultFromName: process.env.RESEND_FROM_NAME || 'Suits & Sandals',
    apiKey: process.env.RESEND_API_KEY || '',
  }),
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: vercelPostgresAdapter({
    pool: {
      // Runtime goes through the Neon pooler (PgBouncer). `payload migrate`
      // (CI) sets PAYLOAD_MIGRATING and takes the direct host instead: DDL
      // and the migration ledger's locks are session-level, which transaction
      // pooling does not carry.
      connectionString:
        (process.env.PAYLOAD_MIGRATING === 'true' && process.env.POSTGRES_URL_NON_POOLING) ||
        process.env.POSTGRES_URL ||
        '',
      // `next build` prerenders with several worker processes, each holding
      // its own pool (pg default: 10). Every backend on Neon caches the
      // relcache for the ~470 Payload tables it touches, so dozens of build
      // connections exhaust the compute's RAM and Postgres answers
      // `out of memory` (53200) mid-prerender. Cap the pool per build worker;
      // runtime (Fluid Compute) keeps the pg default.
      max: process.env.NEXT_PHASE === 'phase-production-build' ? 2 : undefined,
    },
    // Drizzle push is ON by default (local dev iterates against the Docker DB
    // via push — never migrations; Payload forbids mixing the two on one DB).
    // It is opt-out (PAYLOAD_DB_PUSH=false) so the TUI's "dev against prod" mode
    // and CI can run without risking schema mutations; prod migrates via CI.
    push: process.env.PAYLOAD_DB_PUSH !== 'false',
    beforeSchemaInit: [
      // Ask RAG embedding index (src/features/ask/schema.ts) — derived data,
      // not a Payload collection. Needs the pgvector extension (see the
      // ask_embeddings migration; local docker image is pgvector/pgvector).
      ({ schema }) => ({
        ...schema,
        tables: {
          ...schema.tables,
          ask_embeddings: askEmbeddingsTable,
        },
      }),
    ],
  }),
  onInit: guardDbPool,
  collections: [
    // Website — publishing surfaces with public URLs
    Pages,
    Posts,
    WorkPages,
    LabPages,
    ExpertisePages,
    AudiencePages,
    ContactPages,
    // Content Hub — canonical, channel-agnostic source material
    Organizations,
    Projects,
    CaseStudies,
    LabProjects,
    Testimonials,
    // Assets
    Media,
    Resources,
    AssetLibraries,
    // Taxonomy
    Capabilities,
    Industries,
    Platforms,
    Categories,
    // Inbox
    Inquiries,
    BlockedSenders,
    AskQuestions,
    // Newsletter
    Newsletters,
    Audiences,
    Subscribers,
    // System
    Users,
  ],
  cors: [getServerSideURL()].filter(Boolean),
  endpoints: [
    ...newsletterPublicEndpoints,
    ...askEndpoints,
    geoEndpoint,
    agentMediaEndpoint,
    agentResourcesEndpoint,
  ],
  plugins: [
    ...plugins,
    s3Storage({
      collections: {
        // Object served publicly from the R2 custom domain (CDN edge cache,
        // zero egress). Frontend builds that URL via NEXT_PUBLIC_MEDIA_URL;
        // the CMS `usageStatus` gate still controls API visibility of the doc.
        media: true,
        // Same bucket and public domain as Media, under its own prefix so a
        // resource can never overwrite an image that shares its filename.
        resources: { prefix: 'resources' },
      },
      bucket: R2_BUCKET,
      config: r2ClientConfig,
    }),
    // After s3Storage on purpose: it needs the uploaded object to exist.
    resourceDownloadHeaders,
  ],
  globals: [
    Home,
    InsightsIndex,
    LabIndex,
    WorksIndex,
    ExpertiseIndex,
    AudienceIndex,
    Header,
    Footer,
  ],
  // Nothing reads GraphQL: the site uses the Local API and MCP uses REST.
  // Off, so there is no second public query surface to guard or pay for.
  graphQL: { disable: true },
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (req.user?.collection === 'users') return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [newsletterSendTask, askQuestionRetentionTask],
  },
})
