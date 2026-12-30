import { EventEmitter } from 'node:events'
import type { Payload } from 'payload'
import { expect, it, vi } from 'vitest'
import { guardDbPool } from './guardDbPool'

it('survives a dropped connection, idle or checked out', () => {
  const pool = new EventEmitter()
  const warn = vi.fn()
  guardDbPool({ db: { drizzle: { $client: pool } }, logger: { warn } } as unknown as Payload)

  const dropped = new Error('Connection terminated unexpectedly')
  expect(() => pool.emit('error', dropped)).not.toThrow()
  expect(warn).toHaveBeenCalledOnce()

  const client = new EventEmitter()
  pool.emit('connect', client)
  expect(() => client.emit('error', dropped)).not.toThrow()
})
