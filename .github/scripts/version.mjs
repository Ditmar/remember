// Raises the version people see: node .github/scripts/version.mjs none|patch|minor|major
// app.json holds it; package.json and package-lock.json follow. The build number is EAS's.
// Prints version=… and changed=… for $GITHUB_OUTPUT.
import { readFileSync, writeFileSync } from 'node:fs'

const bump = process.argv[2] ?? 'none'
const steps = { none: -1, major: 0, minor: 1, patch: 2 }
if (!(bump in steps)) throw new Error(`Bump with none, patch, minor or major, not "${bump}".`)

const read = (file) => readFileSync(file, 'utf8')
const app = read('app.json')
const current = JSON.parse(app).expo.version
if (!/^\d+\.\d+\.\d+$/.test(current)) throw new Error(`The version of app.json is not X.Y.Z: "${current}".`)

const parts = current.split('.').map(Number)
if (steps[bump] >= 0) {
  parts[steps[bump]] += 1
  parts.fill(0, steps[bump] + 1)
}
const next = parts.join('.')

if (next !== current) {
  // Only the value changes, so app.json keeps its layout.
  const written = app.replace(/("version"\s*:\s*")[^"]*(")/, `$1${next}$2`)
  if (JSON.parse(written).expo.version !== next) throw new Error('Could not write the version of app.json.')
  writeFileSync('app.json', written)

  const json = (file, change) => {
    const data = JSON.parse(read(file))
    change(data)
    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`)
  }
  json('package.json', (data) => (data.version = next))
  json('package-lock.json', (data) => {
    data.version = next
    if (data.packages?.['']) data.packages[''].version = next
  })
}

console.log(`version=${next}`)
console.log(`changed=${next !== current}`)
