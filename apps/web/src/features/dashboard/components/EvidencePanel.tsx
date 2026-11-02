import { CameraIcon } from '../../../components/ui/icons'

export function EvidencePanel() {
  return (
    <section className="panel evidence" aria-labelledby="evidence-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title panel__title--large" id="evidence-title">
            Camera &amp; evidence
          </h2>
          <p className="panel__subtitle">ESP32-CAM · photo evidence</p>
        </div>
      </header>

      <div className="evidence__empty">
        <span className="evidence__icon">
          <CameraIcon />
        </span>
        <h3 className="evidence__title">No evidence yet</h3>
        <p className="evidence__text">Images will appear when the camera flow is connected.</p>
      </div>

      <p className="evidence__note">No live stream assumed</p>
    </section>
  )
}
