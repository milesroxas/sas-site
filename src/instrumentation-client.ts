// Sentry browser config: runs on every page load, before hydration, across all
// route groups (frontend, admin, email preview). Error monitoring only, run as
// a legitimate interest: sendDefaultPii stays off, so no IP is stored.
//
// No session replay here, deliberately. Replay records what a visitor does,
// which EU regulators treat as needing consent even when it is used for
// debugging (CNIL draft recommendation on session replay, February 2026), and
// this file runs before any consent. Replay lives in PostHog instead, behind the
// c15t `measurement` category. Leaving it out also keeps the replay bundle and
// its compression worker off every page (docs/performance-audit-work-pages.md
// P0-2). Gating and sampling live in ../sentry.shared.
import * as Sentry from '@sentry/nextjs'
import { initBotId } from 'botid/client/core'
import { sentryBaseOptions } from '../sentry.shared'
import { BOT_PROTECTED_ROUTES } from './utilities/botid/routes'

// NEXT_PUBLIC_VERCEL_ENV is exposed automatically by Vercel's system env
// vars: 'production' | 'preview' | 'development'. The browser bundle cannot
// see the unprefixed VERCEL_ENV the server runtimes use.
const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV

Sentry.init({
  ...sentryBaseOptions(vercelEnv),

  integrations: [
    // Mirror console.error/warn into Sentry logs for debugging context.
    Sentry.consoleLoggingIntegration({ levels: ['error', 'warn'] }),
  ],

  enableLogs: true,

  ignoreErrors: [
    // A view transition skipped because the tab went to the background. React
    // treats this as no error and commits the update without animating, but it
    // drops only Chrome's bare "Transition was aborted because of invalid state"
    // by exact match. Chrome 157 appends the reason, so React hands the error to
    // Next's onRecoverableError, which reports it. Matched by substring, the
    // filter keeps other abort reasons (a duplicate view-transition-name, say)
    // reaching Sentry.
    'Transition was aborted because of invalid state. Document hidden',
    // A script injected into the page (an extension or an in-app browser)
    // reading JSON-LD blocks. No code of ours does this, and every block we
    // emit carries `@context`.
    '["@context"].toLowerCase',
  ],
})

// Vercel BotID: signs the public form writes so their handlers can tell a
// browser from a script. Security, not measurement, so it does not wait on
// consent; it sets no analytics identity. Route list and the crawler-safety
// contract live in ./utilities/botid/routes.
initBotId({ protect: BOT_PROTECTED_ROUTES })

// Instruments App Router navigations as pageload/navigation transactions.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
