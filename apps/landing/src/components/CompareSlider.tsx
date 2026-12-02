import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Copy, ScreenId } from '../content'
import { COMPARE_START, markIfLoaded, positionForKey, positionFromPointer } from '../screens'
import { Preview, PreviewBar } from './Preview'

type CompareSliderProps = {
  screen: ScreenId
  copy: Copy
  light: string
  dark: string
  sampleData: boolean
}

/*
 * The same screen in the light (left) and dark (right) theme, in one browser frame. The
 * light image sits on top, clipped at the divider. Drag anywhere in the frame, click or
 * tap a spot, or focus the handle and use the arrow keys, Home, and End. `touch-action:
 * pan-y` keeps vertical scrolling on touch. There is no animated hint, so reduced motion
 * needs nothing extra. If either image fails, the hero falls back to the normal Preview.
 */
export function CompareSlider({ screen, copy, light, dark, sampleData }: CompareSliderProps) {
  const [position, setPosition] = useState(COMPARE_START)
  const [loaded, setLoaded] = useState({ light: false, dark: false })
  const [failed, setFailed] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  if (failed) return <Preview screen={screen} copy={copy} />

  const ready = loaded.light && loaded.dark
  const markLoaded = (theme: 'light' | 'dark') => setLoaded((current) => (current[theme] ? current : { ...current, [theme]: true }))

  function moveTo(clientX: number) {
    const rect = bodyRef.current?.getBoundingClientRect()
    if (rect) setPosition(positionFromPointer(clientX, rect.left, rect.width))
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    moveTo(event.clientX)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragging.current) moveTo(event.clientX)
  }

  function stopDragging() {
    dragging.current = false
  }

  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const next = positionForKey(event.key, position)
    if (next === undefined) return
    event.preventDefault()
    setPosition(next)
  }

  const rounded = Math.round(position)
  const valueText = copy.preview.compareValue
    .replace('{light}', String(rounded))
    .replace('{dark}', String(100 - rounded))

  return (
    <figure className="preview preview--large compare">
      <PreviewBar />
      <div
        ref={bodyRef}
        className="preview__body compare__body"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
      >
        <img
          className={`preview__image compare__image${ready ? ' is-loaded' : ''}`}
          src={dark}
          alt={copy.screenAlt[screen]}
          decoding="async"
          draggable={false}
          onLoad={() => markLoaded('dark')}
          onError={() => setFailed(true)}
          ref={(image) => markIfLoaded(image, () => markLoaded('dark'))}
        />
        <img
          className={`preview__image compare__image compare__image--top${ready ? ' is-loaded' : ''}`}
          src={light}
          alt=""
          decoding="async"
          draggable={false}
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          onLoad={() => markLoaded('light')}
          onError={() => setFailed(true)}
          ref={(image) => markIfLoaded(image, () => markLoaded('light'))}
        />
        {ready ? (
          <>
            <span className="compare__label compare__label--light" aria-hidden="true">
              {copy.preview.light}
            </span>
            <span className="compare__label compare__label--dark" aria-hidden="true">
              {copy.preview.dark}
            </span>
            <div className="compare__divider" style={{ left: `${position}%` }}>
              <span
                className="compare__handle"
                role="slider"
                tabIndex={0}
                aria-label={copy.preview.compareLabel}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={rounded}
                aria-valuetext={valueText}
                onKeyDown={onKeyDown}
              />
            </div>
            {sampleData && <span className="chip chip--sample">{copy.preview.sampleData}</span>}
          </>
        ) : (
          <span className="skeleton preview__skeleton" aria-hidden="true" />
        )}
      </div>
    </figure>
  )
}
