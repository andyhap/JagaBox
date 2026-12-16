/*
 * The public GitHub repository of JagaBox. Setting it to '' turns every GitHub button and
 * the MIT License link back into disabled "Repository coming soon" placeholders.
 */
export const REPOSITORY_URL = 'https://github.com/andyhap/JagaBox'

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
