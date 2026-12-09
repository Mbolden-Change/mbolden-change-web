// Makes public/medi-cal-tracker/share.png (1200x630): the tracker's headline
// and its map at the latest month, on cream. Run it from frontend/ with the
// site running locally (npm run build && npm start):
//
//   node scripts/medi-cal-tracker-share.mjs [http://localhost:3000]
import {chromium} from 'playwright'

const site = process.argv[2] ?? 'http://localhost:3000'
const browser = await chromium.launch()
const page = await browser.newPage({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1})
await page.goto(`${site}/medi-cal-tracker`, {waitUntil: 'networkidle'})
await page.evaluate(() => document.fonts.ready)
await page.evaluate(() => {
  const root = document.querySelector('#home').parentElement
  const card = document.createElement('div')
  card.style.cssText =
    'position:fixed;inset:0;z-index:99999;background:var(--bg);display:grid;grid-template-columns:1fr 600px;gap:40px;align-items:center;padding:40px 44px 40px 56px'
  const words = document.createElement('div')
  words.append(document.querySelector('.kick').cloneNode(true), document.querySelector('h1').cloneNode(true))
  words.querySelector('.kick').style.cssText = 'font-size:22px;margin-bottom:20px'
  words.querySelector('.beta').style.fontSize = '16px'
  words.querySelector('h1').style.cssText = 'font-size:64px;margin:0;max-width:none'
  const map = document.querySelector('#mapbox')
  map.style.minHeight = '0'
  card.append(words, map)
  root.append(card)
  dispatchEvent(new Event('resize'))
})
await page.waitForTimeout(800)
await page.screenshot({path: 'public/medi-cal-tracker/share.png'})
await browser.close()
console.log('Wrote public/medi-cal-tracker/share.png')
