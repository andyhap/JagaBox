// Left brand panel shared by the Login and Forgot Password screens.
export function AuthBrand() {
  return (
    <section className="auth-brand" aria-labelledby="auth-headline">
      <div className="auth-brand__identity">
        <span className="auth-brand__logo" aria-hidden="true">
          S
        </span>
        <div>
          <p className="auth-brand__name">SmartSafe</p>
          <p className="auth-brand__tagline">Secure device monitoring</p>
        </div>
      </div>
      <p className="auth-brand__headline" id="auth-headline">
        Your valuables,
        <br />
        kept safe.
      </p>
      <p className="auth-brand__copy">
        Monitor your SmartSafe, keep track of important events,
        <br />
        and protect what matters most.
      </p>
    </section>
  )
}
