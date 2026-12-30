import type { Payload } from 'payload'

type PoolClient = { on(event: 'error', listener: (err: Error) => void): unknown }
type Pool = {
  on(event: 'error', listener: (err: Error) => void): unknown
  on(event: 'connect', listener: (client: PoolClient) => void): unknown
}

/**
 * Keeps a dropped database connection from being an uncaught exception.
 *
 * Neon closes connections when its compute suspends or restarts. The pool
 * discards the dead client by itself, but announces it as an `error` event,
 * and an `error` event with no listener throws in Node. Payload's Vercel
 * adapter adds no listener. A client checked out for a transaction needs its
 * own: the pool only listens while a client is idle. A query in flight still
 * rejects to its caller, so nothing is hidden here.
 */
export function guardDbPool(payload: Payload) {
  const { $client: pool } = payload.db.drizzle as unknown as { $client: Pool }
  pool.on('error', (err) => {
    // The message only: pg hangs the whole client off the error.
    payload.logger.warn(`Idle database connection dropped: ${err.message}`)
  })
  pool.on('connect', (client) => {
    client.on('error', () => {})
  })
}
