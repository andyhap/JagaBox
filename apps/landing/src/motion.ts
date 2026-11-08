/*
 * Motion for the landing page: a GSAP-style eased scroll to sections and the
 * reveal-on-scroll of content. No library: requestAnimationFrame, an easing curve,
 * and IntersectionObserver. Everything turns off when the visitor prefers reduced motion.
 */

import type { CSSProperties } from 'react'

const SCROLL_GAP_PX = 16

/** Staggers items in a list: each waits a little longer than the one before it. */
export function revealOrder(index: number): CSSProperties {
  return { '--reveal-order': index } as CSSProperties
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The cubic in-out curve, GSAP's power2.inOut: slow start, fast middle, slow finish. */
export function easeInOutCubic(progress: number): number {
  const t = Math.min(Math.max(progress, 0), 1)
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/** Longer distances take longer, within limits, so short hops stay quick. */
export function scrollDuration(distance: number): number {
  return Math.round(Math.min(Math.max(450 + Math.abs(distance) * 0.35, 600), 1400))
}

let activeScroll = 0

/** Scrolls the window to `top` with easing. A wheel, touch, or key press by the visitor stops it. */
export function smoothScrollTo(top: number): Promise<void> {
  const start = window.scrollY
  const maxTop = document.documentElement.scrollHeight - window.innerHeight
  const target = Math.min(Math.max(top, 0), Math.max(maxTop, 0))
  const distance = target - start

  cancelAnimationFrame(activeScroll)
  if (prefersReducedMotion() || Math.abs(distance) < 2) {
    window.scrollTo(0, target)
    return Promise.resolve()
  }

  const duration = scrollDuration(distance)
  const startedAt = performance.now()

  return new Promise((resolve) => {
    const stop = () => {
      cancelAnimationFrame(activeScroll)
      cleanup()
      resolve()
    }
    const cleanup = () => {
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchstart', stop)
      window.removeEventListener('keydown', stop)
    }
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchstart', stop, { passive: true })
    window.addEventListener('keydown', stop)

    const step = (now: number) => {
      const progress = (now - startedAt) / duration
      window.scrollTo(0, start + distance * easeInOutCubic(progress))
      if (progress < 1) {
        activeScroll = requestAnimationFrame(step)
      } else {
        cleanup()
        resolve()
      }
    }
    activeScroll = requestAnimationFrame(step)
  })
}

/** Where a section's top should land: just under the sticky navbar. */
function sectionTop(element: HTMLElement): number {
  const navbar = document.querySelector('.navbar-wrap')
  const offset = (navbar?.getBoundingClientRect().bottom ?? 0) + SCROLL_GAP_PX
  return window.scrollY + element.getBoundingClientRect().top - offset
}

/*
 * Takes over clicks on in-page links (#about, #faq, ...): eased scroll, the address bar
 * updated, and focus moved to the section so keyboard and screen reader users follow.
 */
export function enableSmoothAnchors(): () => void {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]')
    const id = link?.getAttribute('href')?.slice(1)
    const target = id ? document.getElementById(id) : null
    if (!link || !target) return

    event.preventDefault()
    const top = id === 'home' || id === 'main' ? 0 : sectionTop(target)
    history.pushState(null, '', `#${id}`)
    void smoothScrollTo(top).then(() => {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    })
  }

  document.addEventListener('click', onClick)
  return () => document.removeEventListener('click', onClick)
}

/*
 * Reveal on scroll: elements marked data-reveal start transparent and offset (only once
 * index.html has added the reveal-ready class) and ease in whenever they enter the
 * viewport. When one leaves, it resets, so it plays again on the way back, decided by the
 * project owner on 8 Nov 2026. It comes in from below when scrolling down and from above
 * when scrolling up. The state lives in data attributes, not classes, so React re-renders
 * never undo it.
 */
export function enableReveal(): () => void {
  const root = document.documentElement
  const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    elements.forEach((element) => element.setAttribute('data-revealed', ''))
    root.classList.remove('reveal-ready')
    return () => {}
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting) {
          target.setAttribute('data-revealed', '')
        } else {
          // Out of view: reset, remembering the side it left by, so it returns from there.
          target.removeAttribute('data-revealed')
          target.setAttribute('data-reveal-from', boundingClientRect.top < 0 ? 'above' : 'below')
        }
      }
    },
    // A small fixed margin, not a percentage: on a tall screen a percentage could keep the
    // footer, which sits at the very bottom of the page, from ever crossing the line.
    { rootMargin: '0px 0px -40px 0px', threshold: 0.1 },
  )
  elements.forEach((element) => observer.observe(element))
  return () => observer.disconnect()
}
