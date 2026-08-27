/*
 * One-shot asset localizer for the Experience section.
 * Downloads the window frame + 3 ambient clips into public/, then swaps
 * the remote URLs in src/components/Experience.jsx for local paths.
 * The component file is only modified if EVERY download succeeds.
 *
 *   Run from the portfolio-site folder:   node scripts/localize-assets.mjs
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')

const ASSETS = [
  {
    url: 'https://soft-zoom-63098134.figma.site/_assets/v11/0b4a435b2df2747593c43d7a1c9b4578f7d8d90c.png',
    to: 'public/images/exp-frame.png',
    local: '/images/exp-frame.png',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_081042_df7202bf-bd80-4b2b-bbc6-1f09ba2870e9.mp4',
    to: 'public/video/exp-1.mp4',
    local: '/video/exp-1.mp4',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_092026_dd05b805-ea0f-40b2-8c52-332b88502592.mp4',
    to: 'public/video/exp-2.mp4',
    local: '/video/exp-2.mp4',
  },
  {
    url: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260702_080959_4cac5234-3573-464e-a5b7-76b94b8a7d61.mp4',
    to: 'public/video/exp-3.mp4',
    local: '/video/exp-3.mp4',
  },
]

const COMPONENT = path.join(ROOT, 'src/components/Experience.jsx')

console.log('Downloading', ASSETS.length, 'assets…')
for (const a of ASSETS) {
  const res = await fetch(a.url)
  if (!res.ok) {
    console.error(`✗ ${a.url} → HTTP ${res.status}. Aborting — component NOT modified.`)
    process.exit(1)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  const dest = path.join(ROOT, a.to)
  await mkdir(path.dirname(dest), { recursive: true })
  await writeFile(dest, buf)
  console.log(`✓ ${a.to}  (${(buf.length / 1024 / 1024).toFixed(1)} MB)`)
}

let src = await readFile(COMPONENT, 'utf8')
let swapped = 0
for (const a of ASSETS) {
  if (src.includes(a.url)) {
    src = src.split(a.url).join(a.local)
    swapped++
  }
}
await writeFile(COMPONENT, src, 'utf8')
console.log(`\nDone. ${swapped}/${ASSETS.length} URLs swapped to local paths in Experience.jsx.`)
console.log('Refresh the dev server — the section now runs fully offline.')
