import { type DemoRole } from '../api/generated/portal';
export type ScenarioStep = { key: string; label: string; role: DemoRole; path: string };

export type Scenario = { id: string; title: string; summary: string; steps: ScenarioStep[] };

export type RouteTick = { pattern: RegExp; keys: string[] };
