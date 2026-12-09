/**
 * The small pieces the tracker page and the homepage block share: counties,
 * month names, the signed percentage and the map's color scale.
 */
export type RampKey = 'lang' | 'undoc_children' | 'adult_expansion'

export const BASE = '2025-01'
export const CTY = ['Santa Clara', 'San Mateo', 'San Francisco', 'Alameda'] as const

const NMS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const mlab = (m: string) => NMS[+m.slice(5) - 1] + ' ' + m.slice(0, 4)
export const mfull = (m: string) => MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4)

/** A signed percentage with a real minus sign, such as −32.5%. */
export const sg = (v: number | null | undefined) =>
  v == null || isNaN(v) ? 'n/a' : Math.abs(v) < 0.05 ? '0%' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1) + '%'

/** Map shading, lightest (no change) to darkest (the largest drop). Teal for language, fuchsia for undocumented. */
export const RAMP: Record<RampKey, string[]> = {
  lang: ['#e3f5f9', '#8fd6e5', '#2fb0cb', '#0a7f99', '#05394a'],
  undoc_children: ['#f8e1f2', '#e58fcf', '#c23fa3', '#8a1a6e', '#4a0a3b'],
  adult_expansion: ['#f8e1f2', '#e58fcf', '#c23fa3', '#8a1a6e', '#4a0a3b'],
}
/** The drop, in percent, that gets the darkest shade. */
export const RAMP_MAX: Record<RampKey, number> = {lang: 22, undoc_children: 40, adult_expansion: 40}

const hex = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
/** The shade for a change of v percent, where a drop of mx percent or more is darkest. */
export const col = (r: RampKey, v: number, mx: number) => {
  const s = RAMP[r]
  const t = Math.max(0, Math.min(1, -v / mx)) * (s.length - 1)
  const a = Math.floor(Math.min(t, s.length - 1.001))
  const f = t - a
  const A = hex(s[a])
  const B = hex(s[a + 1])
  return `rgb(${A.map((x, j) => Math.round(x + (B[j] - x) * f)).join(',')})`
}
