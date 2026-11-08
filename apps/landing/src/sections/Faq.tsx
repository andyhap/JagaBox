import { useState } from 'react'
import { PlusMinusIcon } from '../components/icons'
import type { Copy } from '../content'
import { revealOrder } from '../motion'

// Accordion: questions always show; the first answer starts open, as in the frame.
export function Faq({ copy }: { copy: Copy }) {
  const { faq } = copy
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="section container faq" id="faq" aria-labelledby="faq-title">
      <header className="faq__intro" data-reveal>
        <p className="section__label">{faq.label}</p>
        <h2 className="section__title faq__title" id="faq-title">
          {faq.title}
        </h2>
        <p className="section__subtitle">{faq.subtitle}</p>
      </header>

      <div className="faq__list">
        {faq.items.map((item, index) => {
          const isOpen = openIndex === index
          const buttonId = `faq-question-${index}`
          const panelId = `faq-answer-${index}`
          return (
            <div key={index} className={`faq__item${isOpen ? ' is-open' : ''}`} data-reveal style={revealOrder(index)}>
              <h3 className="faq__question">
                <button
                  type="button"
                  className="faq__button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                >
                  <span>{item.question}</span>
                  <PlusMinusIcon className="faq__icon" />
                </button>
              </h3>
              <div className="faq__answer" id={panelId} role="region" aria-labelledby={buttonId} hidden={!isOpen}>
                <p>{item.answer}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
