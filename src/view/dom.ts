/** Short ways to build page elements and write times. */
import type { Millis } from '../core/units.ts'

export function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag)
  created.className = className
  created.append(...children)
  return created
}

export function button(className: string, onClick: () => void, ...children: (Node | string)[]) {
  const created = element('button', className, ...children)
  created.type = 'button'
  created.addEventListener('click', onClick)
  return created
}

export function clockTime(time: number): string {
  const total = Math.floor(time / 1_000)
  const hours = Math.floor(total / 3_600)
  const minutes = Math.floor(total / 60) % 60
  const seconds = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${String(hours)}:${String(minutes).padStart(2, '0')}:${seconds}` : `${String(minutes)}:${seconds}`
}

export function duration(time: Millis): string {
  const tenths = Math.round(Math.abs(time) / 100)
  if (tenths < 600) return `${(tenths / 10).toFixed(1)} s`
  return `${String(Math.floor(tenths / 600))}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`
}

export function signedDuration(time: Millis): string {
  return `${time < 0 ? '−' : '+'}${duration(time)}`
}
