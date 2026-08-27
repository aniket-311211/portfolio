import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))

/**
 * Stamps the real origin into index.html at build time.
 *
 * canonical/og:url/og:image have to be absolute — crawlers will not resolve a
 * relative path — but the deploy URL isn't known while writing the markup.
 * Vercel exposes the production domain as VERCEL_PROJECT_PRODUCTION_URL (it
 * follows a custom domain too, once one is attached), so the placeholder is
 * substituted during the build and nothing has to be edited by hand.
 * SITE_ORIGIN overrides it anywhere else; local builds keep the placeholder.
 */
function siteOrigin() {
  const fromEnv =
    process.env.SITE_ORIGIN ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '')
  const origin = fromEnv.replace(/\/$/, '')
  return {
    name: 'site-origin',
    transformIndexHtml(html) {
      if (!origin) return html
      return html.split('https://YOUR-DOMAIN.example').join(origin)
    },
  }
}

export default defineConfig({
  plugins: [react(), siteOrigin()],
  resolve: {
    alias: {
      // Resolve three's addons straight off disk instead of through the
      // package "exports" map. Some installs of three refuse the deep
      // `three/examples/jsm/...` path; this makes it work regardless, and
      // keeps `three/addons/...` (the modern alias) working too.
      'three/examples/jsm': path.resolve(here, 'node_modules/three/examples/jsm'),
      'three/addons': path.resolve(here, 'node_modules/three/examples/jsm'),
    },
  },
  optimizeDeps: {
    // pre-bundle the loader so a cold dev server doesn't choke on it
    include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js'],
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
})
