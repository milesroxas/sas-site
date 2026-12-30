import { expect, it, vi } from 'vitest'
import { guardedRenderer } from './guarded-renderer'

const { construct } = vi.hoisted(() => ({ construct: vi.fn() }))
vi.mock('three', () => ({
  WebGLRenderer: class {
    constructor(options: unknown) {
      construct(options)
    }
  },
}))

type Props = Parameters<ReturnType<typeof guardedRenderer>>[0]
const props = { canvas: document.createElement('canvas'), antialias: true } as Props

it('builds the renderer with its own options over the defaults', () => {
  const onRefused = vi.fn()
  guardedRenderer({ antialias: false }, onRefused)(props)
  expect(construct).toHaveBeenCalledWith({ canvas: props.canvas, antialias: false })
  expect(onRefused).not.toHaveBeenCalled()
})

it('reports a refused context instead of throwing or rejecting', async () => {
  construct.mockImplementationOnce(() => {
    throw new Error('Error creating WebGL context.')
  })
  const onRefused = vi.fn()
  const result = guardedRenderer({}, onRefused)(props)
  expect(onRefused).toHaveBeenCalledOnce()
  const settled = await Promise.race([
    Promise.resolve(result).then(
      () => 'resolved',
      () => 'rejected',
    ),
    new Promise((resolve) => setTimeout(resolve, 10, 'pending')),
  ])
  expect(settled).toBe('pending')
})
