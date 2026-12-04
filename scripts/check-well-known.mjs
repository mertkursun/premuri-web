// Fails the build when Vite did not copy the app-link files into dist/.well-known/.
import { readFileSync } from 'node:fs'

const FILES = ['dist/.well-known/apple-app-site-association', 'dist/.well-known/assetlinks.json']

for (const file of FILES) {
  try {
    JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    console.error(`check-well-known: ${file} is missing or not valid JSON (${error.message})`)
    process.exit(1)
  }
}
console.log('check-well-known: app-link files present')
