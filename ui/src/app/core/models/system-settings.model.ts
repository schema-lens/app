export const HOST_VALIDATIONS = ['NON_LOCAL_IP', 'IP_ONLY', 'FULL'] as const;
export const IP_VERSIONS = ['BOTH', 'IPV4', 'IPV6'] as const;

export type HostValidationSetting = typeof HOST_VALIDATIONS[number];
export type IpVersionSetting = typeof IP_VERSIONS[number];

export interface PublicSystemSettings {
  registrationEnabled: boolean;
  registrationCaptchaEnabled: boolean;
  landingPageEnabled: boolean;
  maxProjectsPerUser: number | null;
  maxModelsPerUser: number | null;
  hostValidation: HostValidationSetting;
  ipVersion: IpVersionSetting;
}
