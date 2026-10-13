// Frontend folder-structure check from PET_PORTAL_ARCHITECTURE.md section 18.1.
// Runs inside the `tools` container (plain node, no dependencies).
//
// Fails if:
//  - a .tsx file is not named after its folder (except src/main.tsx)
//  - a component folder lacks Name.css or index.ts
//  - index.ts exports anything other than the component
//  - a folder holds more than one non-test .tsx
//  - a .css file has no sibling component (exception: app/global.css)

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'

const root = join(process.cwd(), 'frontend', 'src')
const problems = []

function walk(dir) {
  const entries = readdirSync(dir)
  const tsx = entries.filter((e) => e.endsWith('.tsx') && !e.endsWith('.test.tsx'))
  const css = entries.filter((e) => e.endsWith('.css'))
  const rel = relative(root, dir) || '.'
  const folderName = basename(dir)

  if (rel === '.') {
    for (const f of tsx) {
      if (f !== 'main.tsx') problems.push(`${rel}/${f}: .tsx outside a component folder (only src/main.tsx is allowed)`)
    }
  } else {
    if (tsx.length > 1) problems.push(`${rel}: more than one non-test .tsx (${tsx.join(', ')})`)
    for (const f of tsx) {
      const name = f.slice(0, -4)
      if (name !== folderName) {
        problems.push(`${rel}/${f}: component file is not named after its folder "${folderName}"`)
        continue
      }
      if (!entries.includes(`${name}.css`)) problems.push(`${rel}: missing ${name}.css`)
      if (!entries.includes('index.ts')) {
        problems.push(`${rel}: missing index.ts`)
      } else {
        const index = readFileSync(join(dir, 'index.ts'), 'utf8').trim()
        const expected = `export { ${name} } from './${name}'`
        if (index !== expected) problems.push(`${rel}/index.ts: must contain exactly: ${expected}`)
      }
    }
    for (const f of css) {
      const name = f.slice(0, -4)
      const isGlobal = rel === 'app' && f === 'global.css'
      if (!isGlobal && !entries.includes(`${name}.tsx`)) problems.push(`${rel}/${f}: css file without a sibling ${name}.tsx`)
    }
  }

  for (const e of entries) {
    const full = join(dir, e)
    if (statSync(full).isDirectory() && e !== 'node_modules') walk(full)
  }
}

try {
  statSync(root)
} catch {
  console.log('check-components: frontend/src not found, nothing to check')
  process.exit(0)
}

walk(root)

if (problems.length) {
  console.error('check-components: FAIL')
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}
console.log('check-components: clean')
