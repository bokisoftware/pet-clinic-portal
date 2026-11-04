export type Values = { name: string; phone: string };

export type ProfileFormProps = { persist: (values: Values) => Promise<void> };
