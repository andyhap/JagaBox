import { GitHubLink } from '../components/GitHubLink'
import { ArrowUpRightIcon } from '../components/icons'
import { Preview } from '../components/Preview'
import { publicRepositoryUrl, REPOSITORY_URL } from '../config'
import type { Copy } from '../content'

export function Hero({ copy }: { copy: Copy }) {
  const hasRepository = publicRepositoryUrl(REPOSITORY_URL) !== undefined

  return (
    <section className="hero container" id="home" aria-labelledby="hero-title">
      <div className="hero__text">
        <p className="eyebrow">{copy.hero.eyebrow}</p>
        <h1 className="hero__title" id="hero-title">
          {copy.hero.title}
        </h1>
        <p className="hero__description">{copy.hero.description}</p>
        <GitHubLink className="button button--primary hero__cta" copy={copy.github}>
          {copy.hero.cta}
          <ArrowUpRightIcon className="button__icon" />
        </GitHubLink>
        <p className="hero__status">
          {copy.hero.status}
          {!hasRepository && ` · ${copy.github.soon}`}
        </p>
      </div>

      <div className="hero__visual">
        <Preview screen="dashboard" copy={copy} />
        <p className="hero__caption">{copy.hero.caption}</p>
      </div>
    </section>
  )
}
