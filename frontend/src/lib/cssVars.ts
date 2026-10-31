export type CssVars = Record<`--${string}`, string>

export function cssVars(vars: CssVars): (element: HTMLElement | null) => void {
  return (element) => {
    if (!element) return
    for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, value)
  }
}
