import { Injectable } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import config from '../../config/config';

export interface GoogleProfile {
  sub: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

/** Wraps Google ID-token verification so tests can replace it. */
@Injectable()
export class GoogleVerifier {
  private client: OAuth2Client;

  isConfigured(): boolean {
    return !!config.googleClientId;
  }

  async verify(idToken: string): Promise<GoogleProfile> {
    if (!this.client) this.client = new OAuth2Client(config.googleClientId);
    const ticket = await this.client.verifyIdToken({ idToken, audience: config.googleClientId });
    const payload = ticket.getPayload();
    return { sub: payload.sub, email: payload.email, emailVerified: !!payload.email_verified, name: payload.name };
  }
}
