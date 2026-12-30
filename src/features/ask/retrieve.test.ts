import type { Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ASK_MODEL_API_KEY_VAR } from './model'
import { pageRetrievalQuery, prepareRetrieval, retrievalQueries } from './retrieve'

describe('retrievalQueries', () => {
  it('is the question alone on a first turn', () => {
    expect(retrievalQueries('How do we start?', null)).toEqual(['How do we start?'])
  })

  it('adds the previous turn as a second form on a follow-up, the default search', () => {
    expect(retrievalQueries('What about for nonprofits?', 'Do you work with startups?')).toEqual([
      'What about for nonprofits?',
      'Do you work with startups?\nWhat about for nonprofits?',
    ])
  })

  it('caps the combined form from the front, so the current question always survives', () => {
    const [, combined] = retrievalQueries('What results did it get?', 'x'.repeat(900))
    expect(combined).toHaveLength(700)
    expect(combined.endsWith('\nWhat results did it get?')).toBe(true)
  })
})

describe('pageRetrievalQuery', () => {
  it('puts the page title where the question left its subject out', () => {
    expect(pageRetrievalQuery('What results did it get?', 'Interchecks')).toBe(
      'About Interchecks: What results did it get?',
    )
  })

  it('caps from the front, so the question always survives', () => {
    const query = pageRetrievalQuery('What results did it get?', 'x'.repeat(900))
    expect(query).toHaveLength(700)
    expect(query.endsWith(': What results did it get?')).toBe(true)
  })
})

describe('prepareRetrieval by keywords', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('skips an index row whose document is gone', async () => {
    vi.stubEnv(ASK_MODEL_API_KEY_VAR, '')
    const payload = {
      find: vi.fn().mockResolvedValue({ docs: [{ id: 1, title: 'Pricing for startups' }] }),
      logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
    } as unknown as Payload
    const found = await prepareRetrieval(payload, ['startups pricing']).search()
    expect(payload.find).toHaveBeenCalled()
    expect(found.sources).toEqual([])
  })
})
