import { useLanguage } from './language'
import { About } from './sections/About'
import { Demo } from './sections/Demo'
import { Faq } from './sections/Faq'
import { Features } from './sections/Features'
import { Footer } from './sections/Footer'
import { Hero } from './sections/Hero'
import { HowItWorks } from './sections/HowItWorks'
import { Navbar } from './sections/Navbar'
import { TechStack } from './sections/TechStack'

// The public JagaBox landing page (docs/design/handoffs/landing-page-design-handoff.md).
// Static and light-only: no API, no login, no cookies, no forms.
export function App() {
  const { language, setLanguage, t } = useLanguage()

  return (
    <>
      <a className="skip-link" href="#main">
        {t.nav.skip}
      </a>
      <Navbar copy={t} language={language} onLanguageChange={setLanguage} />
      <main id="main">
        <Hero copy={t} />
        <About copy={t} />
        <HowItWorks copy={t} />
        <Features copy={t} />
        <Demo copy={t} />
        <TechStack copy={t} />
        <Faq copy={t} />
      </main>
      <Footer copy={t} />
    </>
  )
}
