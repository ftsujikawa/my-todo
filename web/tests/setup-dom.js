import { JSDOM } from 'jsdom'
import { afterAll } from 'vitest'

// Resolve the browser environment from this web package, even when Vitest is
// provided by the parent repository.
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:8000', pretendToBeVisual: true })
const originals = new Map()
for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis) || ['window', 'document', 'navigator', 'Event', 'EventTarget', 'FormData'].includes(key)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: dom.window[key] })
  }
}
afterAll(() => {
  dom.window.close()
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
})
