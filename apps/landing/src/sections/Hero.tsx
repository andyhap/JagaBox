import { GitHubLink } from '../components/GitHubLink'
import { CompareSlider } from '../components/CompareSlider'
import { GitHubIcon } from '../components/icons'
import { Preview } from '../components/Preview'
import type { Copy } from '../content'
import { revealOrder } from '../motion'
import { comparePair, screenshots } from '../screens'

export function Hero({ copy }: { copy: Copy }) {
  // The slider needs both Dashboard files; until then the hero shows the normal preview.
  const pair = comparePair(screenshots.dashboard)

  return (
    <section className="hero container" id="home" aria-labelledby="hero-title">
      <div className="hero__text" data-reveal>
        <p className="eyebrow">{copy.hero.eyebrow}</p>
        <h1 className="hero__title" id="hero-title">
          {copy.hero.title}
        </h1>
        <p className="hero__description">{copy.hero.description}</p>
        <GitHubLink className="button button--primary hero__cta" copy={copy.github}>
          <GitHubIcon className="button__icon" />
          {copy.hero.cta}
        </GitHubLink>
      </div>

      <div className="hero__visual" data-reveal style={revealOrder(2)}>
        {pair ? (
          <CompareSlider screen="dashboard" copy={copy} sampleData={screenshots.dashboard.sampleData} {...pair} />
        ) : (
          <Preview screen="dashboard" copy={copy} />
        )}
        <p className="hero__caption">{copy.hero.caption}</p>
      </div>
    </section>
  )
}
