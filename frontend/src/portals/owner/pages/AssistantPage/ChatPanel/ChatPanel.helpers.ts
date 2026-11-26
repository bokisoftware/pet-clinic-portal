export function suggestionsFor(petName: string | undefined): string[] {
  if (!petName)
    return [
      'Which vaccinations does a dog need each year?',
      'How do I keep ticks and fleas away?',
      'Which foods are poisonous to pets?',
    ];
  return [
    `Is ${petName} due for any vaccinations?`,
    `How much exercise does ${petName} need?`,
    `What should I watch for after ${petName}'s last visit?`,
  ];
}
