import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative, basename } from 'node:path'

const root = join(process.cwd(), 'frontend', 'src')
const problems = []

const COMPONENT_FILES = ['tsx', 'css', 'types.ts', 'constants.ts', 'helpers.ts', 'hooks.ts']

function checkRootFiles(rel, tsx) {
  for (const f of tsx) {
    if (f !== 'main.tsx') problems.push(`${rel}/${f}: .tsx outside a component folder (only src/main.tsx is allowed)`)
  }
}

function checkIndex(dir, rel, name, entries) {
  if (!entries.includes('index.ts')) {
    problems.push(`${rel}: missing index.ts`)
    return
  }
  const index = readFileSync(join(dir, 'index.ts'), 'utf8').trim()
  const expected = `export { ${name} } from './${name}';`
  if (index !== expected) problems.push(`${rel}/index.ts: must contain exactly: ${expected}`)
}

function checkFolderFiles(dir, rel, name, entries) {
  const allowed = new Set(['index.ts', ...COMPONENT_FILES.map((s) => `${name}.${s}`)])
  for (const e of entries) {
    if (statSync(join(dir, e)).isDirectory() || allowed.has(e)) continue
    if (e.startsWith(`${name}.`) && /\.test(\.types|\.helpers)?\.tsx?$/.test(e)) continue
    problems.push(`${rel}/${e}: a component folder holds only ${name}.tsx, .css, .types.ts, .constants.ts, .helpers.ts, .hooks.ts, index.ts and ${name}.*.test files`)
  }
}

function checkComponent(dir, rel, entries, file) {
  const name = file.slice(0, -4)
  if (name !== basename(dir)) {
    problems.push(`${rel}/${file}: component file is not named after its folder "${basename(dir)}"`)
    return
  }
  if (!entries.includes(`${name}.css`)) problems.push(`${rel}: missing ${name}.css`)
  checkFolderFiles(dir, rel, name, entries)
  checkIndex(dir, rel, name, entries)
}

function checkCss(rel, entries) {
  for (const f of entries.filter((e) => e.endsWith('.css'))) {
    const name = f.slice(0, -4)
    const isGlobal = rel === 'app' && f === 'global.css'
    if (!isGlobal && !entries.includes(`${name}.tsx`)) problems.push(`${rel}/${f}: css file without a sibling ${name}.tsx`)
  }
}

function checkFolder(dir, entries) {
  const tsx = entries.filter((e) => e.endsWith('.tsx') && !e.endsWith('.test.tsx'))
  const rel = relative(root, dir) || '.'
  if (rel === '.') {
    checkRootFiles(rel, tsx)
    return
  }
  if (tsx.length > 1) problems.push(`${rel}: more than one non-test .tsx (${tsx.join(', ')})`)
  for (const file of tsx) checkComponent(dir, rel, entries, file)
  checkCss(rel, entries)
}

function walk(dir) {
  if (relative(root, dir) === 'test-utils') return
  const entries = readdirSync(dir)
  checkFolder(dir, entries)
  for (const e of entries) {
    const full = join(dir, e)
    if (statSync(full).isDirectory() && e !== 'node_modules') walk(full)
  }
}

const GROUPS = ['account', 'appointments', 'auth', 'files', 'layout', 'messaging', 'pets', 'records', 'team', 'ui']
const IMPORT = /(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g

function sourceFiles(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const full = join(dir, e)
    if (statSync(full).isDirectory()) {
      if (relative(root, full) !== join('api', 'generated')) sourceFiles(full, out)
    } else if (/\.tsx?$/.test(e) && !/\.test\.tsx?$/.test(e)) out.push(full)
  }
  return out
}

function checkPlacement() {
  const shared = join(root, 'components')
  for (const e of readdirSync(shared)) {
    if (!GROUPS.includes(e)) problems.push(`components/${e}: not one of the groups (${GROUPS.join(', ')})`)
  }
  const components = GROUPS.flatMap((group) => {
    const dir = join(shared, group)
    try {
      return readdirSync(dir).map((name) => join(dir, name)).filter((full) => statSync(full).isDirectory())
    } catch {
      return []
    }
  })
  const users = new Map(components.map((c) => [c, new Set()]))
  for (const file of sourceFiles(root)) {
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const target = normalize(join(dirname(file), match[1]))
      const owner = components.find((c) => target === c || target.startsWith(`${c}/`))
      if (owner && !file.startsWith(`${owner}/`)) users.get(owner).add(file)
    }
  }
  for (const [component, files] of users) {
    const rel = relative(root, component)
    const portals = new Set([...files].map((f) => relative(root, f).split('/').slice(0, 2).join('/')))
    if (files.size < 2) problems.push(`${rel}: used by ${files.size} file; nest it inside its user or move it to its portal`)
    else if (portals.size === 1 && [...portals][0].startsWith('portals/'))
      problems.push(`${rel}: only ${[...portals][0]} uses it; move it to ${[...portals][0]}/components`)
  }
}

try {
  statSync(root)
} catch {
  console.log('check-components: frontend/src not found, nothing to check')
  process.exit(0)
}

walk(root)
checkPlacement()

if (problems.length) {
  console.error('check-components: FAIL')
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}
console.log('check-components: clean')
