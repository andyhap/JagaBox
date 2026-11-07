import type { ScreenId } from './content'

/*
 * Screenshot per screen (handoff section 15). None exist yet, so every preview shows the
 * "Screenshot coming soon" placeholder. To add one, put the light-theme screenshot in
 * public/screens/ (WebP, about 2880 px wide) and set its path here, for example
 * dashboard: { src: '/screens/dashboard.webp', sampleData: true }.
 * `sampleData` adds the "Sample data" chip, required while a screen shows sample values.
 */
export const screenshots: Record<ScreenId, { src?: string; sampleData: boolean }> = {
  dashboard: { sampleData: true },
  monitoring: { sampleData: true },
  alerts: { sampleData: true },
  evidence: { sampleData: true },
  notifications: { sampleData: true },
  login: { sampleData: false },
}
