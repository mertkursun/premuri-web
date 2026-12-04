// Fails the build when Vite did not copy the app-link files into dist/.well-known/,
// or when they still hold placeholder values on Render or CI (locally that is only a warning).
import { readFileSync } from 'node:fs'

const FILES = ['dist/.well-known/apple-app-site-association', 'dist/.well-known/assetlinks.json']
const PLACEHOLDER_PATTERN = /TEAMID_PLACEHOLDER|TODO_/
const IS_DEPLOY_BUILD = Boolean(process.env.RENDER || process.env.CI)

function readFile(file) {
  try {
    const text = readFileSync(file, 'utf8')
    JSON.parse(text)
    return text
  } catch (error) {
    console.error(`check-well-known: ${file} is missing or not valid JSON (${error.message})`)
    process.exit(1)
  }
}

const withPlaceholders = FILES.filter((file) => PLACEHOLDER_PATTERN.test(readFile(file)))

if (withPlaceholders.length === 0) {
  console.log('check-well-known: app-link files present')
} else if (IS_DEPLOY_BUILD) {
  console.error(`check-well-known: placeholder values (TEAMID_PLACEHOLDER / TODO_) in ${withPlaceholders.join(', ')}`)
  process.exit(1)
} else {
  console.warn(`check-well-known: warning, placeholder values in ${withPlaceholders.join(', ')}; Render/CI builds will fail`)
}
