import { HalfCircleIcon } from '../components/icons'
import { Preview } from '../components/Preview'
import { SectionHeader } from '../components/SectionHeader'
import { StatusPill } from '../components/StatusPill'
import { compactFeatures, mainFeatures } from '../content'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

export function Features({ copy }: { copy: Copy }) {
  const { features } = copy

  return (
    <section className="section container" id="features" aria-labelledby="features-title">
      <SectionHeader id="features-title" label={features.label} title={features.title} subtitle={features.subtitle} />

      {/* Image and text swap sides on every other row (zig-zag) from tablet width up. */}
      <ol className="feature-list">
        {mainFeatures.map(({ screen, status }, index) => {
          const text = features.main[index]
          return (
            <li key={screen} className={`feature${index % 2 === 1 ? ' feature--reversed' : ''}`} data-reveal>
              <Preview screen={screen} copy={copy} />
              <div className="feature__text">
                <span className="feature__number" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="feature__title">{text?.title}</h3>
                <p className="feature__description">{text?.text}</p>
                <StatusPill status={status} copy={copy} />
              </div>
            </li>
          )
        })}
      </ol>

      <ul className="compact-features">
        {compactFeatures.map(({ mark, status }, index) => {
          const text = features.compact[index]
          return (
            <li key={index} className="card compact-feature" data-reveal style={revealOrder(index)}>
              <div className="compact-feature__heading">
                <span className="monogram" aria-hidden="true">
                  {mark === '◐' ? <HalfCircleIcon /> : mark}
                </span>
                <h3 className="compact-feature__title">{text?.title}</h3>
              </div>
              <p className="compact-feature__text">{text?.text}</p>
              <StatusPill status={status} copy={copy} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
