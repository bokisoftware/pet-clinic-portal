import { Type } from '@sinclair/typebox';
import { AI_FEATURES } from '../../common/ai/features.js';
import { StringEnum } from '../../common/schema.js';

export const AiFeatureKey = StringEnum(AI_FEATURES, {
  title: 'AiFeature',
  description: 'One AI feature that can be switched on or off',
});

export const AiSettingsResponse = Type.Object(
  {
    scope: StringEnum(['clinic', 'personal'], {
      title: 'AiSettingsScope',
      description: 'clinic: one setting for every vet of the clinic; personal: only this account',
    }),
    canChange: Type.Boolean({ description: 'False for a vet who is not a clinic manager' }),
    features: Type.Array(
      Type.Object({ key: AiFeatureKey, on: Type.Boolean() }, { title: 'AiFeatureSetting' }),
    ),
  },
  { title: 'AiSettings' },
);

export const UpdateAiSettingsBody = Type.Object(
  { off: Type.Array(AiFeatureKey, { maxItems: AI_FEATURES.length, uniqueItems: true }) },
  { title: 'UpdateAiSettingsBody', additionalProperties: false },
);
