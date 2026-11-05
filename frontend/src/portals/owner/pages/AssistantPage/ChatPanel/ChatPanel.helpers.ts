export function suggestionsFor(petName: string): string[] {
  return [
    `Is ${petName} due for any vaccinations?`,
    `How much exercise does ${petName} need?`,
    `What should I watch for after ${petName}'s last visit?`,
  ];
}
