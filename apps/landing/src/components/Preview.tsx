import { useState } from 'react'
import type { Copy, ScreenId } from '../content'
import { markIfLoaded, screenshots, sourceFor } from '../screens'
import { useTheme } from '../theme'

type PreviewProps = {
  screen: ScreenId
  copy: Copy
  size?: 'large' | 'small'
}

type ImageState = 'loading' | 'loaded' | 'failed'

export function PreviewBar() {
  return (
    <div className="preview__bar" aria-hidden="true">
      <span className="preview__dot preview__dot--red" />
      <span className="preview__dot preview__dot--amber" />
      <span className="preview__dot preview__dot--green" />
    </div>
  )
}

/*
 * A static screenshot in a light browser frame (handoff section 15), using the file for
 * the site's theme or the only file the screen has. A shimmering skeleton covers the frame
 * until the image has loaded. Without a screenshot, or if it fails to load, the frame says
 * which screen goes there and "Screenshot coming soon"; the vector mockups in Figma are
 * never used as a stand-in.
 */
export function Preview({ screen, copy, size = 'large' }: PreviewProps) {
  const { sampleData } = screenshots[screen]
  const src = sourceFor(screenshots[screen], useTheme())

  return (
    <figure className={`preview preview--${size}`}>
      <PreviewBar />
      <div className="preview__body">
        {/* A new key per file resets the load state when the theme swaps the image. */}
        <PreviewImage key={src ?? 'none'} src={src} screen={screen} copy={copy} sampleData={sampleData} />
      </div>
    </figure>
  )
}

function PreviewImage({
  src,
  screen,
  copy,
  sampleData,
}: {
  src: string | undefined
  screen: ScreenId
  copy: Copy
  sampleData: boolean
}) {
  const [imageState, setImageState] = useState<ImageState>('loading')

  if (src === undefined || imageState === 'failed') {
    return (
      <div className="preview__placeholder">
        <span className="preview__screen">{copy.screens[screen]}</span>
        <span className="preview__soon">{copy.preview.comingSoon}</span>
      </div>
    )
  }

  return (
    <>
      <img
        className={`preview__image${imageState === 'loaded' ? ' is-loaded' : ''}`}
        src={src}
        alt={copy.screenAlt[screen]}
        loading="lazy"
        decoding="async"
        onLoad={() => setImageState('loaded')}
        onError={() => setImageState('failed')}
        ref={(image) => markIfLoaded(image, () => setImageState('loaded'))}
      />
      {imageState === 'loading' && <span className="skeleton preview__skeleton" aria-hidden="true" />}
      {imageState === 'loaded' && sampleData && <span className="chip chip--sample">{copy.preview.sampleData}</span>}
    </>
  )
}
