/**
 * The Bay Area Medi-Cal Enrollment Tracker's explorer: map, timeline, county
 * panel and the About pop-up. A port of the approved build
 * (reference/index.html in the Dec 9 2026 source package), kept close to it
 * line for line so the page behaves the same. It draws into the markup that
 * MediCalTracker.tsx renders.
 *
 * Numbers come from content/medi-cal-tracker/*.json and the timeline text from
 * content/medi-cal-tracker/timeline.ts. Nothing here needs editing for a
 * quarterly update.
 */
import type {TimelineEvent} from '@/content/medi-cal-tracker/timeline'
import {BASE, CTY, RAMP, RAMP_MAX, col, mfull, mlab, sg, type RampKey} from './scale'

type Counts = Array<number | null>

export type SeriesData = {months: string[]; series: Record<string, Record<string, Counts>>}
export type LangData = {months: string[]; langs: string[]; series: Record<string, Record<string, Counts>>}
export type GeoData = {w: number; h: number; main: Record<string, string>; ctx: Record<string, string>}

/** A handwritten note: its image file and the file's size in pixels. */
export type Note = {src: string; w: number; h: number}

export type TrackerOptions = {
  series: SeriesData
  lang: LangData
  geo: GeoData
  timeline: TimelineEvent[]
  latestStep: {t: string; b: string; noteAlt: string}
  /** Keys the engine looks for: speeds, still, everyone, slower and march. A missing note is skipped. */
  notes: Record<string, Note | undefined>
  /** A step was opened with the arrows, a numbered circle or a "See it on the timeline" button. */
  onStep?: (step: number) => void
  /** "By language" or "Undocumented" was chosen. */
  onLens?: (lens: 'language' | 'undocumented') => void
}

type Mode = 'lang' | 'undoc'
type StepKey = number | 'now'
type Card = TimelineEvent | {m: string; d: string; t: string; b: string; ch: string[]; f?: 1; w?: Record<string, string>}

const ESC: Record<string, string> = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ESC[c])
const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
const LCODE: Record<string, string> = {English: 'en', Spanish: 'es', Cantonese: 'yue', Vietnamese: 'vi', Mandarin: 'zh', Tagalog: 'tl', Russian: 'ru', Farsi: 'fa', Arabic: 'ar', Korean: 'ko', Portuguese: 'pt', Cambodian: 'km'}
const NATIVE: Record<string, string> = {English: 'English', Spanish: 'Español', Cantonese: '廣東話', Vietnamese: 'Tiếng Việt', Mandarin: '普通话', Tagalog: 'Tagalog', Russian: 'Русский', Farsi: 'فارسی', Arabic: 'العربية', Korean: '한국어', Portuguese: 'Português', Cambodian: 'ខ្មែរ'}

const ACC: Record<RampKey, string> = {lang: '#35b6cf', undoc_children: '#d24bb0', adult_expansion: '#d24bb0'}

const reducedMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches
const phone = () => matchMedia('(max-width:600px)').matches

/** Starts the explorer inside `root` and returns a function that stops it. */
export function mountTracker(root: HTMLElement, options: TrackerOptions): () => void {
  const {series: D, lang: LG, geo: G, timeline: EV, latestStep, notes: HW, onStep, onLens} = options
  const off = new AbortController()
  const on = {signal: off.signal}
  const rafs = new WeakMap<Element, number>()
  let stopped = false

  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll(s)] as T[]

  const hwImg = (k: string, x: number, y: number, h: number, cls = '') => {
    const n = HW[k] as Note
    const w = (n.w * h) / n.h
    return `<image class="hw ${cls}" href="${n.src}" x="${x}" y="${y}" width="${w}" height="${h}"/>`
  }
  const hwW = (k: string, h: number) => ((HW[k] as Note).w * h) / (HW[k] as Note).h

  // The slider runs from January 2025 to July 2027, past the last month of data.
  const TL: string[] = []
  for (let y = 2025, m = 1; y < 2027 || m <= 7; ) {
    TL.push(`${y}-${String(m).padStart(2, '0')}`)
    if (++m > 12) {
      m = 1
      y++
    }
  }

  let mode: Mode = 'lang'
  let lang = 'Everyone'
  let grp: 'undoc_children' | 'adult_expansion' = 'undoc_children'
  let sel = 'Four counties'
  let i = 0
  let shownEv: StepKey | null = null
  let st = -1
  let anim: ReturnType<typeof setInterval> | null = null

  /* one interface over both datasets */
  const S = () =>
    mode === 'lang'
      ? {
          M: LG.months,
          key: lang,
          rk: 'lang' as RampKey,
          max: RAMP_MAX.lang,
          get: (a: string, k: string) => LG.series[a][k],
          cmp: lang === 'Everyone' ? null : lang === 'English' ? 'Everyone' : 'English',
          cmpName: lang === 'English' ? 'all residents on Medi-Cal' : 'English speakers',
          who: lang === 'Everyone' ? 'people on Medi-Cal' : `Medi-Cal members who speak ${lang}`,
          name: lang === 'Everyone' ? 'Residents on Medi-Cal' : NATIVE[lang] !== lang ? `${lang} speakers (${NATIVE[lang]})` : `${lang} speakers`,
        }
      : {
          M: D.months,
          key: grp as string,
          rk: grp as RampKey,
          max: RAMP_MAX[grp],
          get: (a: string, k: string) => D.series[a][k],
          cmp: grp === 'undoc_children' ? 'other_children' : null,
          cmpName: 'all other children',
          who: grp === 'undoc_children' ? 'undocumented children enrolled' : 'adults enrolled in state-funded coverage',
          name: grp === 'undoc_children' ? 'Undocumented children' : 'Adults in state-funded coverage (mostly undocumented)',
        }
  const last = () => {
    const M = S().M
    return M[M.length - 1]
  }
  const val = (a: string, k: string, m: string) => {
    const s = S()
    const j = s.M.indexOf(m)
    return j < 0 ? null : s.get(a, k)[j]
  }
  const chg = (a: string, k: string, m: string) => {
    const v = val(a, k, m)
    const b = val(a, k, BASE)
    return v == null || !b ? null : (v / b - 1) * 100
  }

  /* map */
  const svg = $<SVGSVGElement>('#map')
  svg.setAttribute('viewBox', `0 0 ${G.w} ${G.h}`)
  svg.innerHTML =
    `<defs><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#2c2833"/><line x1="0" y1="0" x2="0" y2="10" stroke="#4a4552" stroke-width="4"/></pattern></defs>` +
    Object.values(G.ctx).map((d) => `<path class="ctx" d="${d}"/>`).join('') +
    CTY.map((c) => `<path class="cty" tabindex="0" role="button" aria-label="${esc(c)}" data-c="${esc(c)}" d="${G.main[c]}"/>`).join('') +
    `<text class="water" x="40" y="${G.h * 0.55}">Pacific Ocean</text><g id="labs"></g>`
  const LOFF: Record<string, [number, number]> = {'San Francisco': [-20, -62], 'San Mateo': [-28, 10], 'Santa Clara': [10, -10], Alameda: [10, 0]}
  $('#labs').innerHTML = CTY.map((c) => {
    const b = svg.querySelector<SVGPathElement>(`path[data-c="${c}"]`)!.getBBox()
    const [dx, dy] = LOFF[c]
    const x = b.x + b.width / 2 + dx
    const y = b.y + b.height / 2 + dy
    const lead = c === 'San Francisco' ? `<line x1="${b.x + b.width / 2}" y1="${b.y + b.height / 2}" x2="${x}" y2="${y + 24}" stroke="#fff" stroke-width="1.5"/>` : ''
    return `${lead}<rect class="chipbg" data-b="${esc(c)}" rx="10"/><text class="mlab" data-l="${esc(c)}" x="${x}" y="${y}" text-anchor="middle">${esc(c)}</text><text class="mval" data-v="${esc(c)}" data-y="${y}" x="${x}" y="${y + (phone() ? 50 : 30)}" text-anchor="middle"></text>`
  }).join('')
  const tip = $('#tip')
  const box = $('#mapbox')
  const county = (e: Event) => (e.target as Element).closest<SVGPathElement>('path.cty')
  svg.addEventListener(
    'mousemove',
    (e) => {
      const p = county(e)
      if (!p) {
        tip.style.opacity = '0'
        return
      }
      const c = p.dataset.c as string
      const v = chg(c, S().key, TL[i])
      const r = box.getBoundingClientRect()
      tip.textContent = `${c}: ${v == null ? 'not yet published' : sg(v) + ' since Jan 2025'}`
      tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 200) + 'px'
      tip.style.top = e.clientY - r.top + 14 + 'px'
      tip.style.opacity = '1'
    },
    on,
  )
  svg.addEventListener('mouseleave', () => (tip.style.opacity = '0'), on)
  const pick = (c: string) => {
    sel = c
    render()
    if (shownEv != null) showEv(shownEv)
  }
  svg.addEventListener(
    'click',
    (e) => {
      const p = county(e)
      if (p) pick(sel === p.dataset.c ? 'Four counties' : (p.dataset.c as string))
    },
    on,
  )
  svg.addEventListener(
    'keydown',
    (e) => {
      const p = county(e)
      if (p && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        pick(sel === p.dataset.c ? 'Four counties' : (p.dataset.c as string))
      }
    },
    on,
  )

  /* timeline */
  const rng = $<HTMLInputElement>('#rng')
  rng.max = String(TL.length - 1)
  const pos = (j: number) => `${(j / (TL.length - 1)) * 100}%`
  $('#ticks').innerHTML = EV.map(
    (e, k) => `<button class="tick${e.f ? ' fut' : ''}" data-k="${k}" style="left:${pos(TL.indexOf(e.m))}" aria-label="${esc(`${k + 1}. ${e.d}: ${e.t}`)}">${k + 1}</button>`,
  ).join('')
  $('#axis').innerHTML = TL.map((m, j) =>
    m.endsWith('-01') || m.endsWith('-07') ? `<span class="${m.endsWith('-07') ? 'o' : ''}" style="left:${pos(j)}">${mlab(m)}</span>` : '',
  ).join('')
  function placeNow() {
    const f = TL.indexOf(last()) / (TL.length - 1)
    $('#now').style.left = `calc(13px + (100% - 26px) * ${f})`
    rng.style.setProperty('--d', `calc(13px + (100% - 26px) * ${f})`)
  }
  $('#ticks').addEventListener(
    'click',
    (e) => {
      const t = (e.target as Element).closest<HTMLElement>('.tick')
      if (t) go(stepOf(+(t.dataset.k as string)))
    },
    on,
  )
  rng.addEventListener(
    'input',
    () => {
      stop()
      i = +rng.value
      render()
      autoEv()
      let n = -1
      steps().forEach((x, j) => {
        if (TL.indexOf(x.m) <= i) n = j
      })
      st = n
      upd()
    },
    on,
  )

  function showCard(e: Card, k: StepKey) {
    const t = $('#toast')
    const s = S()
    shownEv = k
    const v = e.m <= last() ? chg(sel, s.key, e.m) : null
    const extra = e.w && e.w[s.key] ? ' ' + esc(e.w[s.key]) : ''
    const live =
      v == null
        ? `<div class="live">Not in the data yet. We'll add it when DHCS publishes these months.</div>`
        : `<div class="live">${esc(sel === 'Four counties' ? 'Four Bay Area counties' : sel + ' County')}, ${esc(s.name.toLowerCase().startsWith('residents') ? 'residents on Medi-Cal' : s.name)}: ${sg(v)} since January 2025.${extra}</div>`
    t.className = 'toast on' + (e.f ? ' fut' : '')
    t.innerHTML =
      `<button class="x" aria-label="Close">×</button><div class="d">${esc(e.d)}</div><h3>${esc(e.t)}</h3><p>${esc(e.b)}</p>` +
      `<div class="chips">${(e.ch || []).map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>${live}` +
      (k === 'now' && HW.march ? `<img class="sign" src="${HW.march.src}" alt="${esc(latestStep.noteAlt)}">` : '')
    t.querySelector<HTMLElement>('.x')!.onclick = hideToast
    $$('.tick').forEach((b, j) => b.classList.toggle('cur', j === k))
  }
  function hideToast() {
    $('#toast').className = 'toast'
    shownEv = null
    $$('.tick').forEach((b) => b.classList.remove('cur'))
  }
  const NOWEV = (): Card => ({m: last(), d: mfull(last()), t: latestStep.t, b: latestStep.b, ch: []})
  function showEv(k: StepKey) {
    if (k === 'now') return showCard(NOWEV(), 'now')
    showCard(EV[k], k)
  }
  function autoEv() {
    const k = EV.findIndex((e) => e.m === TL[i])
    if (k >= 0) showEv(k)
    else hideToast()
  }

  /* panel */
  function tween(el: HTMLElement, to: number, f: (v: number) => string) {
    cancelAnimationFrame(rafs.get(el) ?? 0)
    const from = +(el.dataset.v as string) || 0
    el.dataset.v = String(to)
    if (reducedMotion()) {
      el.textContent = f(to)
      return
    }
    const t0 = performance.now()
    const step = (t: number) => {
      if (stopped) return
      const p = Math.min(1, (t - t0) / 450)
      const e = 1 - (1 - p) ** 3
      el.textContent = f(from + (to - from) * e)
      if (p < 1) rafs.set(el, requestAnimationFrame(step))
    }
    rafs.set(el, requestAnimationFrame(step))
  }
  function spark() {
    const el = $<SVGSVGElement>('#spark')
    const W = el.clientWidth
    const H = el.clientHeight
    if (!W) return
    const s = S()
    const M = s.M
    const L = 34
    const R = 12
    const T = 8
    const B = 22
    const iw = W - L - R
    const ih = H - T - B
    const idx = (k: string) => {
      const b = val(sel, k, BASE) as number
      return M.map((_m, j) => {
        const v = s.get(sel, k)[j]
        return v == null ? null : (v / b) * 100
      })
    }
    const a = idx(s.key)
    const c = s.cmp ? idx(s.cmp) : []
    const all = [...a, ...c].filter((v) => v != null) as number[]
    const lo = Math.min(90, Math.floor(Math.min(...all) / 10) * 10)
    const hi = Math.max(105, Math.ceil(Math.max(...all) / 5) * 5) + (s.rk !== 'adult_expansion' ? 12 : 0)
    const x = (j: number) => L + (j / (M.length - 1)) * iw
    const y = (v: number) => T + ((hi - v) / (hi - lo)) * ih
    const ln = (arr: Counts) => {
      let d = ''
      let pen = false
      arr.forEach((v, j) => {
        if (v == null) {
          pen = false
          return
        }
        d += (pen ? 'L' : 'M') + x(j).toFixed(1) + ',' + y(v).toFixed(1)
        pen = true
      })
      return d
    }
    // Dashed bridges over months with no count (October 2025 in the language data):
    // from the last point before each gap to the first point after it.
    const br = (arr: Counts) => {
      let d = ''
      let last = -1
      arr.forEach((v, j) => {
        if (v == null) return
        if (last >= 0 && j - last > 1) d += 'M' + x(last).toFixed(1) + ',' + y(arr[last] as number).toFixed(1) + 'L' + x(j).toFixed(1) + ',' + y(v).toFixed(1)
        last = j
      })
      return d
    }
    const xb = x(M.indexOf(BASE))
    let g = ''
    for (let v = Math.ceil(lo / 10) * 10; v <= hi; v += 10)
      g += `<line x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}" stroke="#3a3641" stroke-width="${v === 100 ? 1.4 : 0.7}"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" fill="#a9a2b0" text-anchor="end">${v}</text>`
    g += `<line x1="${xb}" x2="${xb}" y1="${T}" y2="${T + ih}" stroke="#a9a2b0" stroke-dasharray="2 3"/><text x="${xb}" y="${H - 4}" font-size="11" fill="#a9a2b0" text-anchor="middle">Jan 2025 = 100</text><text x="${L}" y="${H - 4}" font-size="11" fill="#a9a2b0">2024</text>`
    if (s.cmp && br(c)) g += `<path d="${br(c)}" fill="none" stroke="#a9a2b0" stroke-width="1.5" stroke-dasharray="2 4"/>`
    if (s.cmp) g += `<path d="${ln(c)}" fill="none" stroke="#a9a2b0" stroke-width="2" stroke-dasharray="5 4"/>`
    if (br(a)) g += `<path d="${br(a)}" fill="none" stroke="${ACC[s.rk]}" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" opacity="0.85"/>`
    g += `<path d="${ln(a)}" fill="none" stroke="${ACC[s.rk]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`
    let jj = M.indexOf(TL[i])
    if (jj < 0) jj = M.length - 1
    const H2 = W < 420 ? 20 : 25
    const cur = M[jj]
    if (s.rk === 'undoc_children' && cur >= '2025-07') {
      if (HW.speeds) {
        const j7 = M.indexOf('2025-07')
        const px = x(j7)
        const py = y(a[j7] as number)
        g +=
          `<path d="M${px + 6},${T + H2 + 4} Q${px + 2},${(T + H2 + py) / 2} ${px},${py - 7}" fill="none" stroke="#FAD826" stroke-width="1.6" class="hw"/>` +
          hwImg('speeds', Math.min(px - 10, W - R - hwW('speeds', H2)), T, H2)
      }
      const jf = M.indexOf('2026-02')
      if (HW.still && cur >= '2026-01' && jf > 0 && a[jf] != null) {
        g += hwImg('still', x(jf) - hwW('still', H2) - 6, Math.min(y(a[jf] as number) + 6, T + ih - H2), H2)
      }
    } else if (HW.everyone && s.rk === 'lang' && a[jj] != null && (a[jj] as number) < 97 && (!s.cmp || (c[jj] != null && (c[jj] as number) < 97))) {
      const arr = s.cmp ? c : a
      const je = arr.length - 1
      const ey = y(arr[je] as number)
      g += hwImg('everyone', x(je - 3) - hwW('everyone', H2), Math.min(ey + 4, T + ih - H2), H2)
    }
    g +=
      `<line x1="${x(jj)}" x2="${x(jj)}" y1="${T}" y2="${T + ih}" stroke="#fff" stroke-width="1.5"/>` +
      (a[jj] != null ? `<circle cx="${x(jj)}" cy="${y(a[jj] as number)}" r="5.5" fill="#fff" stroke="#121016" stroke-width="2"/>` : '')
    el.innerHTML = g
  }
  function render() {
    const s = S()
    const m = TL[i]
    const LAST = last()
    const has = s.M.includes(m) && m <= LAST
    const acc = ACC[s.rk]
    rng.value = String(i)
    rng.setAttribute('aria-valuetext', mfull(m))
    rng.style.setProperty('--p', `calc(13px + (100% - 26px) * ${Math.min(i, TL.indexOf(LAST)) / (TL.length - 1)})`)
    root.style.setProperty('--fu', acc)
    $('#ramp').style.background = `linear-gradient(90deg,${RAMP[s.rk].join(',')})`
    $('#lmid').textContent = sg(-s.max / 2).replace('.0', '')
    $('#lmax').textContent = sg(-s.max).replace('.0', '')
    $('#lgt').textContent = `${s.name}: change since January 2025`
    CTY.forEach((c) => {
      const p = svg.querySelector<SVGPathElement>(`path[data-c="${c}"]`)!
      const v = has ? chg(c, s.key, m) : null
      p.classList.toggle('nodata', v == null)
      p.classList.toggle('sel', sel === c)
      p.setAttribute('aria-pressed', String(sel === c))
      p.setAttribute('aria-label', `${c} County: ${v == null ? 'no data this month' : sg(v) + ' since January 2025'}`)
      if (v != null) p.style.fill = col(s.rk, v, s.max)
      const value = svg.querySelector<SVGTextElement>(`[data-v="${c}"]`)!
      value.textContent = v == null ? '' : sg(v)
      const a = svg.querySelector<SVGTextElement>(`.mlab[data-l="${c}"]`)!.getBBox()
      const b = value.getBBox()
      const r = svg.querySelector<SVGRectElement>(`[data-b="${c}"]`)!
      const pad = 8
      const x0 = Math.min(a.x, b.width ? b.x : a.x) - pad
      const y0 = a.y - pad / 2
      const x1 = Math.max(a.x + a.width, b.width ? b.x + b.width : 0) + pad
      const y1 = (b.height ? b.y + b.height : a.y + a.height) + pad / 2
      r.setAttribute('x', String(x0))
      r.setAttribute('y', String(y0))
      r.setAttribute('width', String(x1 - x0))
      r.setAttribute('height', String(y1 - y0))
    })
    const place = sel === 'Four counties' ? 'Bay Area' : sel + ' County'
    $('#pname').innerHTML = esc(mode === 'lang' && lang === 'Everyone' ? `${place} residents on Medi-Cal` : `${place} · ${s.name}`).replace(
      'Medi-Cal',
      '<span style="white-space:nowrap">Medi-Cal</span>',
    )
    const n = has ? val(sel, s.key, m) : null
    const c = has ? chg(sel, s.key, m) : null
    const kN = $('#kN')
    const kC = $('#kC')
    if (n == null) {
      cancelAnimationFrame(rafs.get(kN) ?? 0)
      cancelAnimationFrame(rafs.get(kC) ?? 0)
      $('#pmonth').textContent = mfull(m) + (has ? '' : ' · not yet published')
      kN.textContent = has ? 'n/a' : 'Coming'
      kN.dataset.v = '0'
      kC.textContent = ''
      kC.dataset.v = '0'
      $('#kNl').textContent = has ? 'This month is missing from DHCS’s current file.' : `Not in this tracker yet. Latest data: ${mfull(LAST)}.`
      $('#kCl').textContent = ''
    } else {
      $('#pmonth').textContent =
        (sel === 'Four counties' ? 'Santa Clara, San Mateo, San Francisco and Alameda · ' : '') + 'As of ' + mfull(m) + (mode === 'lang' && m >= '2025-11' ? ' · preliminary' : '')
      tween(kN, n, fmt)
      const bb = val(sel, s.key, BASE) as number
      $('#kNl').textContent = s.who + (bb < 1000 ? '. Small group: small changes swing the percentage.' : '')
      kC.style.color = s.rk === 'lang' ? '#5cc6dc' : '#e58fcf'
      tween(kC, c as number, (v) => (m === BASE ? '0%' : sg(v)))
      const b = val(sel, s.key, BASE) as number
      $('#kCl').textContent = n < b ? `since January 2025: ${fmt(b - n)} fewer` : n > b ? `since January 2025: ${fmt(n - b)} more` : 'since January 2025'
    }
    $('#allc').hidden = sel === 'Four counties'
    const oc = has && s.cmp ? chg(sel, s.cmp, m) : null
    const stc = has ? chg('Statewide', s.key, m) : null
    const stTxt =
      stc == null
        ? ''
        : ` Statewide, ${esc(mode === 'lang' && lang === 'Everyone' ? 'all residents on Medi-Cal' : s.name.toLowerCase().replace(/\(.*\)/, '').trim())} changed <b>${sg(stc)}</b>.`
    $('#cmp').innerHTML = s.cmp
      ? (oc == null
          ? `The dashed line shows ${esc(s.cmpName)}, for comparison.`
          : `${esc(s.cmpName[0].toUpperCase() + s.cmpName.slice(1))} in the same place: <b>${sg(oc)}</b> over the same months (dashed line).`) + stTxt
      : (mode === 'lang'
          ? 'All residents on Medi-Cal, every language. Pick a language below to compare it with English speakers.'
          : m >= '2026-01'
            ? 'Most new full-scope enrollment for these adults stopped January 1, 2026, with limited exceptions such as pregnancy. With few new sign-ups, every drop shrinks the program.'
            : 'These adults are in state-funded full-scope Medi-Cal because of their immigration status.') + stTxt
    const mm = has ? m : LAST
    if (mode === 'lang') {
      $('#rhint').textContent = `All languages in ${sel === 'Four counties' ? 'the four counties' : sel}, ${mlab(mm)}. Tap one to map it.${
        ['Everyone', ...LG.langs].some((l) => (val(sel, l, BASE) as number) < 1000) ? ' * Under 1,000 people.' : ''
      }`
      const rows = ['Everyone', ...LG.langs]
        .map((l) => ({l, v: chg(sel, l, mm), n: val(sel, l, BASE) as number}))
        .filter((r) => r.v != null && (r.l === 'Everyone' || r.n >= 100)) as Array<{l: string; v: number; n: number}>
      if (!rows.length) {
        $('#rank').innerHTML = '<p class="nodata">This month is missing from DHCS’s current language file.</p>'
        spark()
        slowNote(mm)
        return
      }
      const ev = rows.shift() as {l: string; v: number; n: number}
      rows.sort((a, b) => a.v - b.v)
      $('#rank').innerHTML = [ev, ...rows]
        .map(
          (r) =>
            ` <button class="rk${r.l === 'English' ? ' ref' : ''}${r.n < 1000 ? ' sm' : ''}"${r.n < 1000 ? ' title="Under 1,000 people in January 2025"' : ''} aria-pressed="${lang === r.l}" data-l="${esc(r.l)}"><span class="ln"><bdi lang="${r.l === 'Everyone' ? 'en' : LCODE[r.l]}">${esc(r.l === 'Everyone' ? 'All residents' : NATIVE[r.l])}</bdi>${r.l !== 'Everyone' && NATIVE[r.l] !== r.l ? `<small>${esc(r.l)}</small>` : ''}</span><span class="t"><i style="width:${Math.min(100, (Math.abs(Math.min(0, r.v)) / s.max) * 100)}%;background:${r.l === 'English' ? '#a9a2b0' : '#35b6cf'}"></i></span><b>${sg(r.v)}</b></button>`,
        )
        .join('')
    } else {
      $('#rhint').textContent = `Counties, ${mlab(mm)}. Tap one to select it.`
      $('#rank').innerHTML = CTY.map((c) => {
        const v = chg(c, s.key, mm)
        return `<button class="rk" aria-pressed="${sel === c}" data-c="${esc(c)}"><span>${esc(c)}</span><span class="t"><i style="width:${v == null ? 0 : Math.min(100, (Math.abs(Math.min(0, v)) / s.max) * 100)}%;background:#d24bb0"></i></span><b>${sg(v)}</b></button>`
      }).join('')
    }
    spark()
    slowNote(mm)
  }
  /** The handwritten "Why slower?" bracket beside the languages that fell more slowly than English. */
  function slowNote(mm: string) {
    ;['#slow', '#slowbk'].forEach((q) => {
      const o = $(q)
      if (o) o.remove()
    })
    if (mode !== 'lang' || mm < '2026-01' || !HW.slower) return
    const eng = chg(sel, 'English', mm)
    if (eng == null) return
    const AS = new Set(['Vietnamese', 'Cantonese', 'Mandarin', 'Korean', 'Cambodian'])
    const all = $$('#rank .rk[data-l]')
    let best: HTMLElement[] = []
    let run: HTMLElement[] = []
    all.forEach((b) => {
      const l = b.dataset.l as string
      const v = chg(sel, l, mm)
      if (AS.has(l) && v != null && v > eng) {
        run.push(b)
        if (run.length > best.length) best = run.slice()
      } else run = []
    })
    const rows = best
    if (rows.length < 3) return
    const rk = $('#rank')
    const p = rk.getBoundingClientRect()
    const r0 = rows.map((r) => r.getBoundingClientRect())
    const top = Math.min(...r0.map((r) => r.top))
    const bot = Math.max(...r0.map((r) => r.bottom))
    const t = rows[0].querySelector('.t')!.getBoundingClientRect()
    const y0 = top - p.top + rk.scrollTop + 4
    const h = bot - top - 8
    const bk = document.createElement('div')
    bk.id = 'slowbk'
    bk.className = 'hwbk'
    bk.style.cssText = `top:${y0}px;height:${h}px;left:${t.right - p.left - 8}px`
    const im = document.createElement('img')
    im.id = 'slow'
    im.className = 'hwnote'
    im.alt = 'Handwritten note: Why slower? Brackets ' + rows.map((r) => r.dataset.l).join(', ') + '.'
    im.src = HW.slower.src
    const sm = innerWidth < 600
    const nh = sm ? 24 : 30
    const nw = (HW.slower.w * nh) / HW.slower.h
    const bx = t.right - p.left - 8
    im.style.height = nh + 'px'
    im.style.top = (sm ? y0 - nh - 2 : y0 + h / 2 - 15) + 'px'
    im.style.left = (sm ? bx - nw + 10 : bx - nw - 6) + 'px'
    im.style.rotate = sm ? '-4deg' : '-8deg'
    rk.appendChild(bk)
    rk.appendChild(im)
  }
  $('#rank').addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLElement>('.rk')
      if (!b) return
      if (b.dataset.l) {
        lang = b.dataset.l
        render()
        if (shownEv != null) showEv(shownEv)
      } else pick(sel === b.dataset.c ? 'Four counties' : (b.dataset.c as string))
    },
    on,
  )
  const setMode = (md: Mode) => {
    mode = md
    st = -1
    hideToast()
    setTimeout(() => !stopped && upd())
    for (const x of $('#mode').children) x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.m === md))
    $('#grp').hidden = md !== 'undoc'
    placeNow()
    if (i > TL.indexOf(last())) i = TL.indexOf(last())
    render()
    if (shownEv != null) showEv(shownEv)
    onLens?.(md === 'lang' ? 'language' : 'undocumented')
  }
  $('#mode').addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (b) setMode(b.dataset.m as Mode)
    },
    on,
  )
  $('#grp').addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLElement>('button')
      if (!b) return
      grp = b.dataset.g as typeof grp
      for (const x of $('#grp').children) x.setAttribute('aria-pressed', String(x === b))
      render()
      if (shownEv != null) showEv(shownEv)
    },
    on,
  )
  $('#allc').addEventListener('click', () => pick('Four counties'), on)
  $$('[data-ev]').forEach((b) =>
    b.addEventListener(
      'click',
      () => {
        go(stepOf(+(b.dataset.ev as string)))
        $('#explore').scrollIntoView({behavior: 'smooth'})
      },
      on,
    ),
  )

  /* About pop-up. While it is open, the rest of the page (site header and footer included) can't be reached. */
  const ov = $('#about')
  let lastF: HTMLElement | null = null
  let madeInert: HTMLElement[] = []
  const setBehindInert = (inert: boolean) => {
    if (!inert) {
      madeInert.forEach((el) => (el.inert = false))
      madeInert = []
      return
    }
    for (let el: HTMLElement = ov; el.parentElement && el !== document.body; el = el.parentElement) {
      for (const sibling of el.parentElement.children) {
        if (sibling === el || !(sibling instanceof HTMLElement) || sibling.inert) continue
        sibling.inert = true
        madeInert.push(sibling)
      }
    }
  }
  const openM = (e?: Event) => {
    e?.preventDefault()
    lastF = document.activeElement as HTMLElement | null
    ov.hidden = false
    setBehindInert(true)
    $('#mclose').focus()
  }
  const closeM = () => {
    ov.hidden = true
    setBehindInert(false)
    lastF?.focus()
  }
  $$('a[href="#about"]').forEach((a) => a.addEventListener('click', openM, on))
  $('#mclose').addEventListener('click', closeM, on)
  ov.addEventListener(
    'click',
    (e) => {
      if (e.target === ov) closeM()
    },
    on,
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (!ov.hidden) {
        if (e.key === 'Escape') closeM()
        return
      }
      if (e.key === 'Escape' && shownEv != null) {
        hideToast()
        return
      }
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const target = e.target as Element
      const tg = target.tagName
      if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return
      // Arrows step only with the focus inside the explorer, or with no focus
      // anywhere while the explorer covers the middle of the screen.
      const ex = $('#explore')
      const r = ex.getBoundingClientRect()
      const inEx = ex.contains(document.activeElement)
      const onBody = document.activeElement === document.body
      if (!(inEx || (onBody && r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5))) return
      if (target.closest && target.closest('.rank')) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        go(st + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        go(st - 1)
      }
    },
    on,
  )

  /* steps */
  const steps = () =>
    [...EV.map((e, k) => ({m: e.m, k: k as StepKey})), {m: last(), k: 'now' as StepKey}].sort((a, b) =>
      a.m < b.m ? -1 : a.m > b.m ? 1 : a.k === 'now' ? -1 : b.k === 'now' ? 1 : 0,
    )
  const stepOf = (k: StepKey) => steps().findIndex((x) => x.k === k)
  function stop() {
    if (anim) clearInterval(anim)
    anim = null
  }
  function animTo(t: number, done: () => void) {
    stop()
    if (reducedMotion() || Math.abs(t - i) <= 1) {
      i = t
      render()
      done()
      return
    }
    const dir = Math.sign(t - i)
    anim = setInterval(
      () => {
        i += dir
        render()
        if (i === t) {
          stop()
          done()
        }
      },
      Math.max(35, 320 / Math.abs(t - i)),
    )
  }
  function upd() {
    const n = steps().length
    $<HTMLButtonElement>('#prev').disabled = st <= 0
    $<HTMLButtonElement>('#next').disabled = st >= n - 1
    $('#stepl').textContent = st < 0 ? 'Start here' : `${st + 1} of ${n}`
    $('#next').classList.toggle('pulse', st < 0)
  }
  function go(n: number) {
    const all = steps()
    if (n < 0 || n >= all.length) return
    st = n
    // Bring the explorer to the top of the screen, just below the site's
    // sticky header (its scroll-margin-top in the stylesheet).
    const ex = $('#explore')
    const below = parseFloat(getComputedStyle(ex).scrollMarginTop) || 0
    const top = ex.getBoundingClientRect().top - below
    if (Math.abs(top) > 24) ex.scrollIntoView({behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start'})
    const sp = all[n]
    hideToast()
    upd()
    animTo(TL.indexOf(sp.m), () => showEv(sp.k))
    onStep?.(n)
  }
  $('#next').addEventListener('click', () => go(st + 1), on)
  $('#prev').addEventListener('click', () => go(st - 1), on)
  $$('[data-go]').forEach((b) =>
    b.addEventListener(
      'click',
      () => {
        stop()
        const [md, l] = (b.dataset.go as string).split(':')
        if (l) {
          if (md === 'lang') lang = l
          else {
            grp = l as typeof grp
            for (const x of $('#grp').children) x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.g === l))
          }
        }
        setMode(md as Mode)
        i = TL.indexOf(last())
        render()
        $('#explore').scrollIntoView({behavior: 'smooth'})
      },
      on,
    ),
  )

  placeNow()
  i = TL.indexOf(last())
  render()
  addEventListener(
    'resize',
    () => {
      svg.querySelectorAll<SVGTextElement>('.mval').forEach((t) => t.setAttribute('y', String(+(t.dataset.y as string) + (phone() ? 50 : 30))))
      render()
      placeNow()
      slowNote(TL[i] <= last() ? TL[i] : last())
    },
    on,
  )
  const sparkSize = new ResizeObserver(() => spark())
  sparkSize.observe($('#spark'))
  upd()
  document.fonts?.ready.then(() => !stopped && render())

  /* data */
  const AREAS = ['Four counties', ...CTY, 'Statewide']
  const csv = () => {
    const r = ['dataset,area,group,month,enrolled']
    AREAS.forEach((a) => {
      ;['undoc_children', 'other_children', 'adult_expansion'].forEach((k) =>
        D.months.forEach((m, j) => r.push(['undocumented', `"${a}"`, k, m, D.series[a][k][j] ?? ''].join(','))),
      )
      ;['Everyone', ...LG.langs].forEach((l) => LG.months.forEach((m, j) => r.push(['language', `"${a}"`, `"${l}"`, m, LG.series[a][l][j] ?? ''].join(','))))
    })
    return r.join('\n')
  }
  const msg = (t: string) => ($('#msg').textContent = t)
  $('#cp').addEventListener(
    'click',
    () =>
      navigator.clipboard.writeText(csv()).then(
        () => msg('Copied. Paste it into any spreadsheet.'),
        () => msg('Copy did not work in this browser.'),
      ),
    on,
  )

  return () => {
    stopped = true
    off.abort()
    stop()
    sparkSize.disconnect()
    setBehindInert(false)
  }
}
