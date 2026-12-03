import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Prints a loud warning while src/config/legal.ts still holds placeholder values. */
function legalPlaceholderWarning(): Plugin {
  return {
    name: 'legal-placeholder-warning',
    buildStart() {
      const source = readFileSync('src/config/legal.ts', 'utf8')
      const left = [...source.matchAll(/^\s+(\w+): "(\[[^"]+\])",/gm)]
      if (left.length === 0) return
      const lines = left.map((m) => `   - ${m[1]}: ${m[2]}`).join('\n')
      this.warn(
        `\n!! LEGAL PLACEHOLDERS REMAIN (${left.length}) in src/config/legal.ts:\n${lines}\n` +
          `!! Do not publish before filling these in. See docs/LEGAL-OPEN-ITEMS.md\n`,
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), legalPlaceholderWarning()],
})
