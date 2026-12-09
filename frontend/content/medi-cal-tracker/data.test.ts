import series from './series.json'
import lang from './lang.json'
import geo from './bay-geo.json'
import {IN_EFFECT, SCHEDULED, TIMELINE} from './timeline'
import {BASE, CTY, col, sg} from '@/components/v2/tracker/scale'

// A quarterly update replaces the JSON files. These checks catch a file whose
// shape the tracker and the homepage block can't read.
const AREAS = ['Four counties', ...CTY, 'Statewide']
type Counts = Array<number | null>

describe('Medi-Cal tracker data', () => {
  it('has every area and group, one count per month', () => {
    for (const area of AREAS) {
      for (const group of ['undoc_children', 'other_children', 'adult_expansion']) {
        expect((series.series as Record<string, Record<string, Counts>>)[area][group]).toHaveLength(series.months.length)
      }
      for (const language of ['Everyone', ...lang.langs]) {
        expect((lang.series as Record<string, Record<string, Counts>>)[area][language]).toHaveLength(lang.months.length)
      }
    }
  })

  it('starts on or before January 2025, in month order', () => {
    for (const months of [series.months, lang.months]) {
      expect(months).toContain(BASE)
      expect([...months].sort()).toEqual(months)
    }
  })

  it('gives the homepage map a count for January 2025 and the latest month', () => {
    const start = series.months.indexOf(BASE)
    for (const county of CTY) {
      const counts = (series.series as Record<string, Record<string, Counts>>)[county].undoc_children
      expect(counts[start]).toBeGreaterThan(0)
      expect(counts[counts.length - 1]).toBeGreaterThan(0)
    }
  })

  it('has a shape for each county', () => {
    for (const county of CTY) expect((geo.main as Record<string, string>)[county]).toMatch(/^M/)
  })
})

describe('Medi-Cal tracker timeline', () => {
  it('is in month order', () => {
    const months = TIMELINE.map((event) => event.m)
    expect([...months].sort()).toEqual(months)
  })

  it('points each policy card at the step with the same date', () => {
    for (const card of [IN_EFFECT, ...SCHEDULED]) {
      const event = TIMELINE[card.step]
      expect(new Date(`${card.when} UTC`).toISOString().slice(0, 7)).toBe(event.m)
    }
  })
})

describe('Medi-Cal tracker scale', () => {
  it('writes changes with a real minus sign', () => {
    expect(sg(-32.52)).toBe('−32.5%')
    expect(sg(0.01)).toBe('0%')
    expect(sg(null)).toBe('n/a')
  })

  it('shades from the lightest to the darkest color', () => {
    expect(col('undoc_children', 0, 40)).toBe('rgb(248,225,242)')
    expect(col('undoc_children', -60, 40)).toBe('rgb(74,10,59)')
  })
})
