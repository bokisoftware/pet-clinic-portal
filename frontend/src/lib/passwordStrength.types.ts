export type PasswordVerdict = { score: number; strong: boolean; advice: string };

export type Judge = (password: string, related: readonly string[]) => PasswordVerdict;
