import { PageHeader } from '../../components/layout/PageHeader'
import { followLink, useCurrentPath } from '../../lib/router'
import './NotFound.css'

// Shown inside the app shell for any path that is not a route. It has no Figma frame
// yet, so it reuses the page header, panel, and button styles.
export function NotFoundPage() {
  const path = useCurrentPath()

  return (
    <div className="page">
      <PageHeader title="Page not found" subtitle="The address does not match any SmartSafe page." />

      <section className="panel not-found" aria-labelledby="not-found-title">
        <p className="not-found__code" aria-hidden="true">
          404
        </p>
        <h2 id="not-found-title" className="panel__title">
          We could not find this page
        </h2>
        <p className="not-found__text">
          Nothing exists at <code className="not-found__path">{path}</code>. Check the address, or use the menu to
          open another page.
        </p>
        <a className="button button--primary not-found__action" href="/" onClick={(event) => followLink(event, '/')}>
          Go to Dashboard
        </a>
      </section>
    </div>
  )
}
