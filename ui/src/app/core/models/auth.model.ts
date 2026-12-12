import { User } from './user.model';

export interface AuthResult {
  user: User;
  rawJwt: string;
}

export enum RegistrationResult {
  SUCCESS = 'SUCCESS',
  USERNAME_TAKEN = 'USERNAME_TAKEN',
  EMAIL_TAKEN = 'EMAIL_TAKEN',
  REGISTRATION_DISABLED = 'REGISTRATION_DISABLED',
}

export type RegistrationFailure = Exclude<RegistrationResult, RegistrationResult.SUCCESS>;
