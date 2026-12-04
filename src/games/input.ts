import { H, W, type Input } from './engine'

// Keyboard (arrows/WASD, digits) + pointer/touch input, mapped to canvas coordinates.
export function attachInput(canvas: HTMLCanvasElement) {
  const keys = new Set<string>()
  let pointer: Input['pointer'] = null
  let down = false
  let click: Input['click'] = null
  let digit: number | null = null

  const toCanvas = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height }
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase()
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault()
    keys.add(k)
    if (/^[1-9]$/.test(k)) digit = Number(k)
  }
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
  const onMove = (e: PointerEvent) => { pointer = toCanvas(e) }
  const onDown = (e: PointerEvent) => {
    pointer = toCanvas(e)
    click = pointer
    down = true
    canvas.setPointerCapture(e.pointerId)
  }
  const onUp = (e: PointerEvent) => {
    down = false
    if (e.pointerType === 'touch') pointer = null
  }
  const onLeave = () => { if (!down) pointer = null }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('pointerleave', onLeave)

  const axis = (neg: string[], pos: string[]) =>
    (pos.some((k) => keys.has(k)) ? 1 : 0) - (neg.some((k) => keys.has(k)) ? 1 : 0)

  return {
    read(): Input {
      const snapshot: Input = {
        dx: axis(['arrowleft', 'a'], ['arrowright', 'd']),
        dy: axis(['arrowup', 'w'], ['arrowdown', 's']),
        pointer,
        down,
        click,
        digit,
      }
      click = null
      digit = null
      return snapshot
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
    },
  }
}
