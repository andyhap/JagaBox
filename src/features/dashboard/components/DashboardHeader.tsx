export function DashboardHeader() {
  return (
    <header className="dashboard-header">
      <div>
        <h1 className="dashboard-header__title">Dashboard overview</h1>
        <p className="dashboard-header__subtitle">
          Monitor your SmartSafe device and review recent activity.
        </p>
      </div>

      <div className="device-chip">
        <div className="device-chip__text">
          <p className="device-chip__name">SmartSafe 01</p>
          <p className="device-chip__meta">Demo device</p>
        </div>
        <span className="device-chip__avatar" aria-hidden="true">
          H
        </span>
      </div>
    </header>
  )
}
