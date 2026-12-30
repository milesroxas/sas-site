import type { Payload, Where } from 'payload'
import type { Search } from '@/payload-types'
import { extractDocMarkdown, readPublicDoc } from '@/shared/content/extract'
import { indexedSourcePath, surfaceByCollection, surfaceDocPath } from '@/shared/content/surfaces'
import { embedQuestions, type NearestChunk, queryNearestChunks } from './embeddings'
import { ASK_MODEL_API_KEY_VAR } from './model'
import type { AskRetrievalPath } from './vocabulary'

export type RetrievedSource = {
  title: string
  url: string
  text: string
  /** The document's best chunk similarity; null on the keyword path, which has none. */
  similarity: number | null
}

export type Retrieval = {
  sources: RetrievedSource[]
  path: AskRetrievalPath
  /** Chunks that cleared the similarity floor, and how many a passage check kept (all, without one). */
  chunks: { candidates: number; kept: number }
}

/**
 * A second opinion on the nearest chunks before they become sources: true
 * keeps a chunk, false drops it. The endpoint hands in Jev's passage check
 * (judge.ts); retrieval only knows that someone may veto a chunk.
 */
export type PassageCheck = (query: string, chunks: NearestChunk[]) => Promise<boolean[]>

export type PreparedRetrieval = {
  /**
   * Searches with one of the prepared queries (the last by default), already
   * embedded. With a `check`, only the chunks it keeps become sources, the
   * similarity floor drops to `CHECKED_MIN_SIMILARITY`, and a check that
   * keeps nothing means no sources: the keyword fallback would hand the model
   * whole documents nobody vetted. `observe` sees the same candidates and
   * changes nothing (shadow mode).
   */
  search: (options?: {
    query?: number
    /**
     * A second query form searched beside `query`, each form's candidates
     * checked against its own words and the kept chunks pooled. For a form
     * that may be wrong (the page form): what it finds is added, and what
     * the first form finds is never lost to it. Embedding path only.
     */
    also?: number
    check?: PassageCheck
    observe?: (query: string, chunks: NearestChunk[]) => void
  }) => Promise<Retrieval>
}

/**
 * Retrieval for the /api/ask endpoint. Embedding search over ask_embeddings
 * is the primary path (semantic recall across every content surface); the
 * original keyword match over the search-plugin index remains as the fallback
 * for when embeddings are unavailable — no API key, empty index (backfill not
 * run), or a transient embedding-API failure.
 *
 * The endpoint knows nothing about any of this: `prepareRetrieval(payload,
 * queries)` is the seam (`retrieveSources` for one query, searched at once),
 * and an empty result still means "refuse rather than guess".
 */

/**
 * Cosine-similarity floor for a chunk to count as evidence. text-embedding-3
 * similarities for genuinely related text sit well above 0.4; unrelated text
 * hovers near 0.1–0.2. 0.3 keeps recall generous — the grounded system prompt
 * is the second line of defense against weak matches.
 */
const MIN_SIMILARITY = 0.3
/**
 * The floor when a passage check vetoes chunks: the check is then the real
 * filter and the floor only a cheap first cut. Measured 2026-09-19 with
 * scripts/ask-judge-eval.ts: at 0.3 "What does it cost?" found nothing, while
 * the FAQ chunk that answers it sat at 0.23 and the check kept it (relevant
 * 0.97, evidence 0.84) and dropped the eleven chunks around it.
 */
const CHECKED_MIN_SIMILARITY = 0.2
const CHUNK_CANDIDATES = 12
const TOP_SOURCES = 4
const MAX_CHUNKS_PER_SOURCE = 3

/** Cap on the follow-up query built from the last two user turns (embedding tokens, not model tokens). */
const MAX_RETRIEVAL_QUERY_CHARS = 700

// Keyword-fallback tuning (unchanged from the MVP keyword retriever).
const MAX_TERMS = 8
const CANDIDATE_LIMIT = 20
const MAX_CHARS_PER_SOURCE = 6_000

const STOPWORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'about',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'me',
  'my',
  'of',
  'on',
  'or',
  'tell',
  'the',
  'to',
  'we',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'with',
  'you',
  'your',
])

export function extractTerms(question: string): string[] {
  const terms = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word))

  return [...new Set(terms)].slice(0, MAX_TERMS)
}

function scoreDoc(doc: Search, terms: string[]): number {
  const title = (doc.title ?? '').toLowerCase()
  const description = (doc.meta?.description ?? '').toLowerCase()

  return terms.reduce((score, term) => {
    let hit = 0
    if (title.includes(term)) hit += 2
    if (description.includes(term)) hit += 1
    return score + hit
  }, 0)
}

/** Group nearest chunks into per-document sources, best match first. */
function chunksToSources(chunks: NearestChunk[]): RetrievedSource[] {
  const byDoc = new Map<string, { url: string; chunks: NearestChunk[] }>()

  for (const chunk of chunks) {
    // Rows are keyed by collection or global slug; a row from a surface that
    // has since left the registry has no page to link and is not evidence.
    const url = indexedSourcePath(chunk.collection, chunk.slug)
    if (!url) continue

    const key = `${chunk.collection}:${chunk.docId}`
    const entry = byDoc.get(key)
    if (entry) {
      if (entry.chunks.length < MAX_CHUNKS_PER_SOURCE) entry.chunks.push(chunk)
    } else if (byDoc.size < TOP_SOURCES) {
      byDoc.set(key, { url, chunks: [chunk] })
    }
  }

  return [...byDoc.values()].map(({ url, chunks: docChunks }) => {
    const { title } = docChunks[0]
    const similarity = Math.max(...docChunks.map((chunk) => chunk.similarity))
    const text = docChunks
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
      .map((chunk) => (chunk.headingPath ? `[${chunk.headingPath}]\n${chunk.text}` : chunk.text))
      .join('\n\n')

    return { title, url, text, similarity }
  })
}

/**
 * The query forms for a turn: the question alone, and on a follow-up the
 * previous user turn prepended. "What about for nonprofits?" embeds badly on
 * its own, so today's path searches with the second; a topic switch is
 * better served by the first. Two user turns, no model rewrite.
 */
export function retrievalQueries(question: string, previousQuestion: string | null): string[] {
  if (!previousQuestion) return [question]
  return [question, `${previousQuestion}\n${question}`.slice(-MAX_RETRIEVAL_QUERY_CHARS)]
}

/**
 * The query form for a question that leaves its subject to the page it was
 * asked on: "What results did it get?" on a case study embeds as a question
 * about nothing, so the page's title is put where the subject is missing.
 * The title is the index's own (journeyPages.ts). Whether to search with it
 * is the judge's call (`open_reference`), and then only beside the plain
 * form (`also`). Measured 2026-09-19: as "About Interchecks: What results did
 * it get?" the passage check kept the case study's results section (relevant
 * 0.71, evidence 0.85); as the title on a line of its own it kept nothing.
 */
export function pageRetrievalQuery(question: string, pageTitle: string): string {
  return `About ${pageTitle}: ${question}`.slice(-MAX_RETRIEVAL_QUERY_CHARS)
}

/** The chunks nearest an embedded query that clear the similarity floor. */
const nearestToEmbedding = (payload: Payload, embedding: number[], minSimilarity: number) =>
  queryNearestChunks(payload, embedding, { limit: CHUNK_CANDIDATES, minSimilarity })

/** The candidate chunks for a query, as the passage check sees them (scripts/ask-judge-eval.ts). */
export async function nearestChunks(payload: Payload, query: string): Promise<NearestChunk[]> {
  const [embedding] = await embedQuestions([query])
  return nearestToEmbedding(payload, embedding, CHECKED_MIN_SIMILARITY)
}

async function retrieveByKeywords(payload: Payload, question: string): Promise<RetrievedSource[]> {
  const terms = extractTerms(question)
  if (terms.length === 0) return []

  const { docs: candidates } = await payload.find({
    collection: 'search',
    depth: 0,
    limit: CANDIDATE_LIMIT,
    pagination: false,
    where: {
      or: terms.flatMap((term): Where[] => [
        { title: { contains: term } },
        { 'meta.description': { contains: term } },
      ]),
    },
  })

  // A row can outlive the document it indexes: the relationship is then gone
  // and Payload leaves `doc` off, whatever the generated type says. Dropped
  // before ranking, so an orphan never takes a source's place.
  const ranked = candidates
    .filter((row) => Boolean(row.doc))
    .map((doc) => ({ doc, score: scoreDoc(doc, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_SOURCES)

  const sources: RetrievedSource[] = []

  for (const { doc } of ranked) {
    const { relationTo, value } = doc.doc
    const id = typeof value === 'object' ? value.id : value
    const surface = surfaceByCollection.get(relationTo)
    if (!surface) continue

    // Read as the public does: the search index can lag an unpublish, and
    // the extractor must only see fields an anonymous visitor can.
    const sourceDoc = (await readPublicDoc(payload, relationTo, id)) as {
      slug?: string | null
      title?: string | null
    } | null
    if (!sourceDoc?.slug || !sourceDoc?.title) continue

    const markdown = await extractDocMarkdown(payload, surface, sourceDoc)
    sources.push({
      title: sourceDoc.title,
      url: surfaceDocPath(surface, sourceDoc.slug),
      text: markdown.slice(0, MAX_CHARS_PER_SOURCE),
      similarity: null,
    })
  }

  return sources
}

/**
 * Starts retrieval for a turn: every query form is embedded at once, in one
 * call, so the endpoint can decide which to search with while the embedding
 * is in flight (judge.ts answers that beside it). A failed embedding is held
 * until `search`, which then falls back to keywords as it always has.
 */
export function prepareRetrieval(payload: Payload, queries: string[]): PreparedRetrieval {
  const embeddings: Promise<number[][] | Error> = process.env[ASK_MODEL_API_KEY_VAR]
    ? embedQuestions(queries).catch((err: unknown) =>
        err instanceof Error ? err : new Error(String(err)),
      )
    : Promise.resolve(new Error(`${ASK_MODEL_API_KEY_VAR} is not set`))

  return {
    search: async ({ query = queries.length - 1, also, check, observe } = {}) => {
      const chunks = { candidates: 0, kept: 0 }

      if (process.env[ASK_MODEL_API_KEY_VAR]) {
        try {
          const embedded = await embeddings
          if (embedded instanceof Error) throw embedded

          const forms = also === undefined || also === query ? [query] : [query, also]
          const found = await Promise.all(
            forms.map(async (form) => {
              const candidates = await nearestToEmbedding(
                payload,
                embedded[form],
                check ? CHECKED_MIN_SIMILARITY : MIN_SIMILARITY,
              )
              if (candidates.length > 0) observe?.(queries[form], candidates)
              const keep =
                check && candidates.length > 0 ? await check(queries[form], candidates) : null
              return { candidates, kept: keep ? candidates.filter((_, i) => keep[i]) : candidates }
            }),
          )
          // A chunk both forms found is one chunk, at the better of its two similarities.
          const pool = (lists: NearestChunk[][]) => {
            const pooled = new Map<string, NearestChunk>()
            for (const chunk of lists.flat()) {
              const key = `${chunk.collection}:${chunk.docId}:${chunk.chunkIndex}`
              const earlier = pooled.get(key)
              if (!earlier || chunk.similarity > earlier.similarity) pooled.set(key, chunk)
            }
            return [...pooled.values()].sort((a, b) => b.similarity - a.similarity)
          }
          const candidates = pool(found.map((form) => form.candidates))
          const kept = pool(found.map((form) => form.kept))
          chunks.candidates = candidates.length
          chunks.kept = kept.length

          const sources = chunksToSources(kept)
          if (sources.length > 0) return { sources, path: 'embedding', chunks }
          // Every candidate was vetoed: that is an answer, not a reason to try keywords.
          if (check && candidates.length > 0) return { sources: [], path: 'none', chunks }
        } catch (err) {
          payload.logger.error({ msg: 'embedding retrieval failed, falling back to keywords', err })
        }
      }

      const sources = await retrieveByKeywords(payload, queries[query])
      return { sources, path: sources.length > 0 ? 'keyword' : 'none', chunks }
    },
  }
}

/** The sources for a question and the path that found them (`none` when nothing did). */
export function retrieveSources(payload: Payload, question: string): Promise<Retrieval> {
  return prepareRetrieval(payload, [question]).search()
}
