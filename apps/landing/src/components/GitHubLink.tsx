import type { ReactNode } from 'react'
import { publicRepositoryUrl, REPOSITORY_URL } from '../config'
import type { Copy } from '../content'

type GitHubLinkProps = {
  className: string
  copy: Copy['github']
  // Defaults to the repository itself; the footer passes the license file.
  href?: string
  children: ReactNode
}

/*
 * A link to the public repository. While REPOSITORY_URL is empty (the repository is still
 * private), it renders as a visibly disabled control that says "Repository coming soon",
 * never as a dead or made-up link.
 */
export function GitHubLink({ className, copy, href, children }: GitHubLinkProps) {
  const target = href ?? publicRepositoryUrl(REPOSITORY_URL)

  if (!target) {
    return (
      <span className={`${className} is-disabled`} role="link" aria-disabled="true" title={copy.soon}>
        {children}
        <span className="visually-hidden"> — {copy.soon}</span>
      </span>
    )
  }

  return (
    <a className={className} href={target} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> {copy.opensInNewTab}</span>
    </a>
  )
}
