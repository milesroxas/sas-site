export type GPUCapability = {
  hasWebGPU: boolean
  hasWebGL2: boolean
  hasWebGL1: boolean
  hasGPU: boolean
  preferredRenderer: 'webgpu' | 'webgl2' | 'webgl1' | 'none'
  dpr: number
  isLowPower: boolean
}

let cachedCapability: GPUCapability | null = null

/**
 * Whether this context type can be created. The probe's context is released
 * straight away: browsers cap live contexts, and one held here is one a real
 * canvas can be refused.
 */
const canCreateContext = (type: 'webgl2' | 'webgl'): boolean => {
  try {
    const gl = document.createElement('canvas').getContext(type) as WebGLRenderingContext | null
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function detectGPUCapability(): GPUCapability {
  if (cachedCapability) {
    return cachedCapability
  }

  if (typeof window === 'undefined') {
    return {
      hasWebGPU: false,
      hasWebGL2: false,
      hasWebGL1: false,
      hasGPU: false,
      preferredRenderer: 'none',
      dpr: 1,
      isLowPower: false,
    }
  }

  const hasWebGPU = 'gpu' in navigator

  const hasWebGL2 = canCreateContext('webgl2')
  const hasWebGL1 = canCreateContext('webgl')

  let preferredRenderer: GPUCapability['preferredRenderer'] = 'none'
  if (hasWebGPU) {
    preferredRenderer = 'webgpu'
  } else if (hasWebGL2) {
    preferredRenderer = 'webgl2'
  } else if (hasWebGL1) {
    preferredRenderer = 'webgl1'
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const isLowPower = window.matchMedia('(any-pointer: coarse) and (hover: none)').matches

  cachedCapability = {
    hasWebGPU,
    hasWebGL2,
    hasWebGL1,
    // Three's WebGLRenderer, behind every effect canvas, needs WebGL2.
    // `navigator.gpu` exists in Chrome even where WebGL is blocked, so neither
    // it nor WebGL1 says a canvas will work.
    hasGPU: hasWebGL2,
    preferredRenderer,
    dpr,
    isLowPower,
  }

  return cachedCapability
}

export function isWebGPUAvailable(): boolean {
  if (typeof window === 'undefined') return false
  return 'gpu' in navigator
}
