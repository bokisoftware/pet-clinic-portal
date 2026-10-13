import { readFileSync } from 'node:fs'

// Prompts are markdown files in prompts/, loaded once, interpolated with a tiny {{var}} helper (section 11).

const cache = new Map<string, string>()

export function loadPrompt(name: string): string {
  let text = cache.get(name)
  if (text === undefined) {
    text = readFileSync(new URL(`./prompts/${name}.md`, import.meta.url), 'utf8')
    cache.set(name, text)
  }
  return text
}

export function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? '')
}
