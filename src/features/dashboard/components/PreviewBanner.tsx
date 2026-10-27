export function PreviewBanner() {
  return (
    <section className="preview-banner" aria-label="Monitoring status">
      <span className="preview-banner__icon" aria-hidden="true">
        i
      </span>
      <div className="preview-banner__text">
        <h2 className="preview-banner__title">Monitoring preview</h2>
        <p className="preview-banner__description">
          No live device connected. Values and event rows below are illustrative placeholders.
        </p>
      </div>
      <p className="status-pill">
        <span className="status-pill__dot" aria-hidden="true" />
        <span className="status-pill__label">Offline</span>
        <span className="status-pill__meta">
          Last sync: <span aria-hidden="true">—</span>
          <span className="visually-hidden">never</span>
        </span>
      </p>
    </section>
  )
}
