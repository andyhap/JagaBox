import { Preview } from '../components/Preview'
import { SectionHeader } from '../components/SectionHeader'
import { demoScreens } from '../content'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

export function Demo({ copy }: { copy: Copy }) {
  const { demo } = copy

  return (
    <section className="section container" id="demo" aria-labelledby="demo-title">
      <SectionHeader id="demo-title" label={demo.label} title={demo.title} subtitle={demo.subtitle} />

      <ol className="demo-list">
        {demoScreens.map((screen, index) => {
          const step = demo.steps[index]
          return (
            <li key={screen} className="card demo-step" data-reveal style={revealOrder(index)}>
              <Preview screen={screen} copy={copy} size="small" />
              <h3 className="demo-step__title">
                <span className="demo-step__number" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {step?.title}
              </h3>
              <p className="demo-step__text">{step?.text}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
