/*
 * The public GitHub repository of JagaBox. Leave it empty while the repository is private:
 * every GitHub button and the MIT License link then show as disabled with "Repository
 * coming soon". Fill it in, for example 'https://github.com/<owner>/JagaBox', once the
 * repository is public (docs/design/handoffs/landing-page-design-handoff.md, section 2).
 */
export const REPOSITORY_URL = ''

/** Only an https link to a github.com repository is used, so a typo cannot point elsewhere. */
export function publicRepositoryUrl(repositoryUrl: string): string | undefined {
  const value = repositoryUrl.trim().replace(/\/+$/, '')
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(value) ? value : undefined
}

/** The license file in the repository, or undefined while there is no public URL. */
export function licenseUrl(repositoryUrl: string): string | undefined {
  const base = publicRepositoryUrl(repositoryUrl)
  return base && `${base}/blob/main/LICENSE`
}
