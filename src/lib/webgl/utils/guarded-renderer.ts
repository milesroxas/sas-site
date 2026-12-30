import type { CanvasProps } from '@react-three/fiber'
import { WebGLRenderer, type WebGLRendererParameters } from 'three'

type DefaultGLProps = Parameters<Extract<CanvasProps['gl'], (...args: never[]) => unknown>>[0]

/**
 * The `gl` prop for a Canvas whose owner has a fallback. A browser can refuse a
 * context after the capability probe passed (its context cap, a GPU that just
 * reset). R3F builds the renderer in an async function nobody awaits, so that
 * throw skips every error boundary and surfaces as an unhandled rejection.
 * Here it reaches `onRefused` instead, and the root stays pending until the
 * owner unmounts the canvas.
 */
export const guardedRenderer =
  (options: WebGLRendererParameters, onRefused: () => void) =>
  async (props: DefaultGLProps): Promise<WebGLRenderer> => {
    try {
      return new WebGLRenderer({ ...(props as WebGLRendererParameters), ...options })
    } catch {
      onRefused()
      return new Promise<WebGLRenderer>(() => {})
    }
  }
