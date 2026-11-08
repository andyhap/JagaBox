import { SectionHeader } from '../components/SectionHeader'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

export function About({ copy }: { copy: Copy }) {
  const { about } = copy

  return (
    <section className="section container" id="about" aria-labelledby="about-title">
      <SectionHeader id="about-title" label={about.label} title={about.title} subtitle={about.subtitle} />

      <div className="about__cards">
        <article className="card about__card" data-reveal>
          <h3 className="card__label">{about.problemLabel}</h3>
          <p className="about__text">{about.problem}</p>
        </article>
        <article className="card about__card" data-reveal style={revealOrder(1)}>
          <h3 className="card__label">{about.solutionLabel}</h3>
          <p className="about__text">{about.solution}</p>
        </article>
      </div>

      <ul className="devices">
        {about.components.map((component, index) => (
          <li key={component.mark} className="card device" data-reveal style={revealOrder(index)}>
            <span className="monogram" aria-hidden="true">
              {component.mark}
            </span>
            <span>
              <span className="device__name">{component.name}</span>
              <span className="device__role">{component.role}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="section__note">{about.note}</p>
    </section>
  )
}
