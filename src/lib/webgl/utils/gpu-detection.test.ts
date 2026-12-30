import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const loseContext = vi.fn()

const detectWith = async (supported: string[]) => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((type: string) =>
    supported.includes(type) ? { getExtension: () => ({ loseContext }) } : null) as never)
  const { detectGPUCapability } = await import('./gpu-detection')
  return detectGPUCapability()
}

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  Object.defineProperty(navigator, 'gpu', { value: {}, configurable: true })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'gpu')
})

it('reports no GPU when WebGL2 is refused, even with navigator.gpu and WebGL1', async () => {
  expect(await detectWith(['webgl'])).toMatchObject({ hasWebGPU: true, hasGPU: false })
})

it('reports a GPU with WebGL2 and releases each probe context', async () => {
  expect(await detectWith(['webgl2', 'webgl'])).toMatchObject({ hasGPU: true })
  expect(loseContext).toHaveBeenCalledTimes(2)
})
