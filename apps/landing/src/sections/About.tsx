import { DeviceIcon } from '../components/DeviceIcon'
import { WrenchIcon } from '../components/icons'
import { SectionHeader } from '../components/SectionHeader'
import { devices } from '../content'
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
        {devices.map(({ id, tone }, index) => {
          const component = about.components[index]
          return (
            <li key={id} className="card device" data-reveal style={revealOrder(index)}>
              <span className={`device__icon device__icon--${tone}`}>
                <DeviceIcon device={id} />
              </span>
              <span className="device__text">
                <span className="device__name">{component?.name}</span>
                <span className="device__role">{component?.role}</span>
              </span>
            </li>
          )
        })}
      </ul>

      {/* JagaBox is the software; the safe itself is built by whoever uses it. */}
      <aside className="build-note" data-reveal aria-labelledby="build-note-title">
        <span className="build-note__icon" aria-hidden="true">
          <WrenchIcon />
        </span>
        <div>
          <h3 className="build-note__title" id="build-note-title">
            {about.buildTitle}
          </h3>
          <p className="build-note__text">{about.buildText}</p>
        </div>
      </aside>

      <p className="section__note">{about.note}</p>
    </section>
  )
}
