export type ScenarioRole = 'vet' | 'owner';

export type ScenarioStep = { key: string; label: string; role: ScenarioRole; path: string };

export type Scenario = { id: string; title: string; summary: string; steps: ScenarioStep[] };
