import type { Static } from '@sinclair/typebox';
import { AI_FEATURE_OFF, AI_FEATURES_BY_ROLE, type AiFeature } from '../../common/ai/features.js';
import type { Actor } from '../../common/auth/actor.js';
import { ForbiddenError, NotFoundError } from '../../common/http/errors.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { AiSettingsResponse } from './ai-settings.schema.js';

export type AiSettingsView = Static<typeof AiSettingsResponse>;

export type AiSettingsDeps = { users: UsersRepo; clinics: ClinicsRepo };

export class AiSettingsService {
  constructor(private readonly deps: AiSettingsDeps) {}

  async isOn(actor: Actor, feature: AiFeature): Promise<boolean> {
    return !(await this.off(actor)).includes(feature);
  }

  async assertOn(actor: Actor, feature: AiFeature): Promise<void> {
    if (!(await this.isOn(actor, feature))) throw new ForbiddenError(AI_FEATURE_OFF);
  }

  async clinicAllows(clinicId: string, feature: AiFeature): Promise<boolean> {
    const clinic = await this.deps.clinics.findById(clinicId);
    return !(clinic?.aiOff ?? []).includes(feature);
  }

  async view(actor: Actor): Promise<AiSettingsView> {
    const off = await this.off(actor);
    const user = await this.deps.users.findById(actor.sub);
    return {
      scope: actor.role === 'vet' ? 'clinic' : 'personal',
      canChange: actor.role !== 'vet' || user?.isManager === true,
      features: AI_FEATURES_BY_ROLE[actor.role].map((key) => ({ key, on: !off.includes(key) })),
    };
  }

  async save(actor: Actor, off: AiFeature[]): Promise<AiSettingsView> {
    const user = await this.deps.users.findById(actor.sub);
    if (!user) throw new NotFoundError('Account not found');
    const mine = off.filter((key) => AI_FEATURES_BY_ROLE[actor.role].includes(key));
    if (actor.role === 'vet') {
      if (!user.isManager || !actor.clinicId)
        throw new ForbiddenError('Only a clinic manager can change the AI settings');
      await this.deps.clinics.update(actor.clinicId, { aiOff: mine });
    } else {
      await this.deps.users.updateById(actor.sub, { preferences: { ...user.preferences, aiOff: mine } });
    }
    return this.view(actor);
  }

  private async off(actor: Actor): Promise<string[]> {
    if (actor.role === 'vet') {
      if (!actor.clinicId) return [];
      return (await this.deps.clinics.findById(actor.clinicId))?.aiOff ?? [];
    }
    return (await this.deps.users.findById(actor.sub))?.preferences.aiOff ?? [];
  }
}
