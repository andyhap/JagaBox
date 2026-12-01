import { PageHeader } from '../../components/layout/PageHeader'
import { useT } from '../../lib/i18n'
import { followLink, useCurrentPath } from '../../lib/router'
import './NotFound.css'

// Shown inside the app shell for any path that is not a route. It has no Figma frame
// yet, so it reuses the page header, panel, and button styles.
export function NotFoundPage() {
  const t = useT()
  const path = useCurrentPath()

  return (
    <div className="page">
      <PageHeader title={t('page.notFound')} subtitle={t('notFound.subtitle')} />

      <section className="panel not-found" aria-labelledby="not-found-title">
        <p className="not-found__code" aria-hidden="true">
          404
        </p>
        <h2 id="not-found-title" className="panel__title">
          {t('notFound.title')}
        </h2>
        <p className="not-found__text">
          {t('notFound.textBefore')} <code className="not-found__path">{path}</code>
          {t('notFound.textAfter')}
        </p>
        <a className="button button--primary not-found__action" href="/" onClick={(event) => followLink(event, '/')}>
          {t('notFound.action')}
        </a>
      </section>
    </div>
  )
}
