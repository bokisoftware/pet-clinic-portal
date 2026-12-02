import type { Static } from '@sinclair/typebox';
import type {
  RegisterBody,
  LoginBody,
  SignupBody,
  UpdateProfileBody,
  ChangePasswordBody,
  ActivateBody,
  MeResponse,
  AuthResponse,
} from './auth.schema.js';

export type RegisterInput = Static<typeof RegisterBody>;
export type LoginInput = Static<typeof LoginBody>;
export type SignupInput = Static<typeof SignupBody>;
export type ProfilePatch = Static<typeof UpdateProfileBody>;
export type PreferencesPatch = NonNullable<ProfilePatch['preferences']>;
export type PasswordChange = Static<typeof ChangePasswordBody>;
export type ActivationInput = Static<typeof ActivateBody>;
export type MeView = Static<typeof MeResponse>;
export type AuthResult = Static<typeof AuthResponse> & { refreshToken: string };
export type AccountLookup = { email: string; clinicSlug?: string | undefined };

export interface DemoSessions {
  isLive(sessionId: string): Promise<boolean>;
  isOpen(sessionId: string): Promise<boolean>;
  isSandboxClinic(clinicId: string): Promise<boolean>;
}
