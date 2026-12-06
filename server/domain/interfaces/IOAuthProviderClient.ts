export interface OAuthProfile {
  provider: 'google' | 'github' | string;
  providerSub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

export interface IOAuthProviderClient {
  exchangeCode(provider: string, code: string, redirectUri: string): Promise<OAuthProfile>;
}
