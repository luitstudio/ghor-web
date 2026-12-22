import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { verifyToken } from '@clerk/backend';

// This verifier deliberately returns only the immutable Clerk subject and expiry.
// It is not yet attached to marketplace guards: account mapping must be completed first.
@Injectable()
export class ClerkTokenVerifier {
  constructor(private readonly config: ConfigService) {}

  async verify(token: string): Promise<{ clerkUserId: string; expiresAt: number }> {
    const issuer = this.config.get<string>('CLERK_ISSUER')?.trim();
    const secretKey = this.config.get<string>('CLERK_SECRET_KEY')?.trim();
    const jwtKey = this.config.get<string>('CLERK_JWT_KEY')?.replace(/\\n/g, '\n').trim();
    if (!issuer || (!secretKey && !jwtKey)) {
      throw new ServiceUnavailableException('Clerk authentication is not configured');
    }
    try {
      const payload = await verifyToken(token, { issuer, secretKey, jwtKey });
      if (!payload.sub || !payload.sid || typeof payload.exp !== 'number') {
        throw new Error('Invalid session claims');
      }
      return { clerkUserId: payload.sub, expiresAt: payload.exp };
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}
