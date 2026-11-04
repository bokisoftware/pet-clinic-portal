export type ProblemDetails = { title?: string; detail?: string; status?: number };

export type ValidationProblem = { title?: string; errors: Record<string, string[]> };
