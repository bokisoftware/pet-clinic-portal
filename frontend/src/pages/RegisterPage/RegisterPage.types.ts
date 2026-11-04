export type Values = { email: string; password: string; displayName: string; phone: string };

export type Field = { name: keyof Values; label: string; type: string; autoComplete: string; testId: string };
