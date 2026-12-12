import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// A file opened directly in the browser cannot fetch the separate route modules.
const { output } = await build({
  build: {
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})

const entry = output.find((item) => item.type === 'chunk' && item.isEntry)
const css = output.find((item) => item.fileName.endsWith('.css'))
const page = output.find((item) => item.fileName === 'index.html')
if (!entry || !css || !page || output.length !== 3) {
  throw new Error('The offline demo requires one HTML file, one stylesheet and one script.')
}

const icon = await readFile('public/nexus.svg', 'base64')
const script = entry.code.replace(/<\/script/gi, '<\\/script')
const html = page.source
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/, () => `<script type="module">${script}</script>`)
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css.source}</style>`)
  .replaceAll('/nexus.svg', `data:image/svg+xml;base64,${icon}`)
if (html.includes(entry.fileName) || html.includes(css.fileName)) {
  throw new Error('The offline demo still references external files.')
}
await writeFile('Nexus.html', html)
console.log('Offline demo ready: Nexus.html')
