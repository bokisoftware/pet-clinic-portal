export type AiFeatureRole = 'owner' | 'vet' | 'admin' | 'api';

export type AiFeature = { title: string; where: string; role: AiFeatureRole; body: string };

export type Explainer = { id: string; title: string; points: string[] };
