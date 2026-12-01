import { Fragment } from 'react'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { useT } from '../../lib/i18n'

// Keeps the designed line breaks, which the dictionary marks with "\n".
function Lines({ text }: { text: string }) {
  return text.split('\n').map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ))
}

// Left brand panel shared by the Login and Forgot Password screens.
export function AuthBrand() {
  const t = useT()

  return (
    <section className="auth-brand" aria-labelledby="auth-headline">
      <div className="auth-brand__identity">
        <BrandLogo className="auth-brand__logo" />
        <div>
          <p className="auth-brand__name">SmartSafe</p>
          <p className="auth-brand__tagline">{t('auth.brand.tagline')}</p>
        </div>
      </div>
      <p className="auth-brand__headline" id="auth-headline">
        <Lines text={t('auth.brand.headline')} />
      </p>
      <p className="auth-brand__copy">
        <Lines text={t('auth.brand.copy')} />
      </p>
    </section>
  )
}
