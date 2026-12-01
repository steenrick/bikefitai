const nl = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 })

export function formatNumber(value: number): string {
  return nl.format(value)
}

export function formatMm(value: number): string {
  return `${formatNumber(value)} mm`
}

export function formatDeg(value: number): string {
  return `${formatNumber(value)}°`
}
