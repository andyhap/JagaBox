import { SectionHeader } from '../components/SectionHeader'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

export function HowItWorks({ copy }: { copy: Copy }) {
  const { how } = copy

  return (
    <section className="section container" id="how-it-works" aria-labelledby="how-title">
      <SectionHeader id="how-title" label={how.label} title={how.title} subtitle={how.subtitle} />

      <ol className="steps">
        {how.steps.map((step, index) => (
          <li key={index} className="card step" data-reveal style={revealOrder(index)}>
            <span className="step__number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="step__title">{step.title}</h3>
            <p className="step__text">{step.text}</p>
          </li>
        ))}
      </ol>

      <p className="section__note">{how.note}</p>
    </section>
  )
}
