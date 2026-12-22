import { generateKeyPairSync } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { sign } from 'jsonwebtoken';
import { ClerkTokenVerifier } from './clerk-token-verifier';

describe('ClerkTokenVerifier', () => {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const issuer = 'https://clerk.example.test';
  const config = new ConfigService({
    CLERK_ISSUER: issuer,
    CLERK_JWT_KEY: keys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  });
  const verifier = new ClerkTokenVerifier(config);
  const session = (claims: Record<string, unknown> = {}) => sign(
    { sid: 'sess_test', ...claims }, keys.privateKey,
    { algorithm: 'RS256', issuer, subject: 'user_test', expiresIn: '1m', header: { alg: 'RS256', cat: 'cl_B7d4PD111AAA' } as never },
  );

  it('verifies a signed, unexpired session from the configured issuer', async () => {
    await expect(verifier.verify(session())).resolves.toMatchObject({ clerkUserId: 'user_test' });
  });

  it('rejects a token without a session ID', async () => {
    await expect(verifier.verify(session({ sid: undefined }))).rejects.toThrow('Invalid or expired session');
  });

  it('rejects a token signed by another issuer', async () => {
    const token = sign({ sid: 'sess_test' }, keys.privateKey, {
      algorithm: 'RS256', issuer: 'https://other.example.test', subject: 'user_test', expiresIn: '1m', header: { alg: 'RS256', cat: 'cl_B7d4PD111AAA' } as never,
    });
    await expect(verifier.verify(token)).rejects.toThrow('Invalid or expired session');
  });

  it('fails closed without a configured issuer and key', async () => {
    await expect(new ClerkTokenVerifier(new ConfigService({})).verify(session()))
      .rejects.toThrow('Clerk authentication is not configured');
  });
});
