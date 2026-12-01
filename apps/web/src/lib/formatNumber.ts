import type { Translate } from './i18n'

const formats = new Map<string, Intl.NumberFormat>()

/** A reading with a fixed number of decimals in the chosen language: 27.4 in English, 27,4 in Indonesian. */
export function formatNumber(value: number, fractionDigits: number, t: Translate): string {
  const id = `${t.locale}:${fractionDigits}`
  let format = formats.get(id)
  if (!format) {
    format = new Intl.NumberFormat(t.locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })
    formats.set(id, format)
  }
  return format.format(value)
}
