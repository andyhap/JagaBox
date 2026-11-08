import { GitHubLink } from '../components/GitHubLink'
import { GitHubIcon } from '../components/icons'
import { licenseUrl, REPOSITORY_URL } from '../config'
import type { Copy } from '../content'

export function Footer({ copy }: { copy: Copy }) {
  const { footer } = copy

  return (
    <footer className="footer container">
      <div className="footer__main" data-reveal>
        <div>
          <a className="brand" href="#home">
            <img className="brand__logo" src="/logo.svg" alt="" width="34" height="34" />
            <span className="brand__name">JagaBox</span>
          </a>
          <p className="footer__tagline">{footer.tagline}</p>
        </div>

        <div className="footer__side">
          <p className="footer__links">
            <GitHubLink className="footer__link" copy={copy.github}>
              <GitHubIcon className="footer__link-icon" />
              {copy.github.label}
            </GitHubLink>
            <span aria-hidden="true">·</span>
            <GitHubLink className="footer__link" copy={copy.github} href={licenseUrl(REPOSITORY_URL)}>
              {footer.license}
            </GitHubLink>
          </p>
          <p className="status status--progress footer__status">{footer.status}</p>
        </div>
      </div>

      <p className="footer__copyright">{footer.copyright}</p>
    </footer>
  )
}
