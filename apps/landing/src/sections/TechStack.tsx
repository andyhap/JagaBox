import { SectionHeader } from '../components/SectionHeader'
import { techBadges } from '../content'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

export function TechStack({ copy }: { copy: Copy }) {
  const { tech } = copy

  return (
    <section className="section container" id="tech" aria-labelledby="tech-title">
      <SectionHeader id="tech-title" label={tech.label} title={tech.title} subtitle={tech.subtitle} />

      <ul className="tech-list">
        {tech.layers.map((layer, index) => (
          <li key={index} className="card tech" data-reveal style={revealOrder(index)}>
            <span className="tech__number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="tech__layer">{layer}</h3>
            <ul className="tech__badges">
              {techBadges[index]?.map((badge) => (
                <li key={badge} className="badge">
                  {badge}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
