import { setLanguage, useT } from '../../lib/i18n'
import { GlobeIcon } from './icons'

// The landing page's switch: it shows only the current language, and pressing it switches to the other one.
export function LanguageToggle() {
  const t = useT()
  const { language } = t

  return (
    <button
      type="button"
      className="language-toggle"
      onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
      aria-label={t('language.switch')}
      title={t('language.switch')}
    >
      <GlobeIcon className="language-toggle__icon" />
      {/* The key restarts the slide-in each time the language changes. */}
      <span key={language} className="language-toggle__code" aria-hidden="true">
        {language.toUpperCase()}
      </span>
    </button>
  )
}
