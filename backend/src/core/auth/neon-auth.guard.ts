import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export type NeonAuthIdentity = {
  subject: string;
  email?: string;
  name?: string;
};

type AuthenticatedRequest = {
  headers: Record<string, string | string[] | undefined>;
  authUser?: NeonAuthIdentity;
};

@Injectable()
export class NeonAuthGuard implements CanActivate {
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
    const issuer = process.env.NEON_AUTH_ISSUER;
    if (!jwksUrl || !issuer) {
      throw new ServiceUnavailableException(
        'Neon Auth JWT verification is not configured',
      );
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const header = Array.isArray(authorization)
      ? authorization[0]
      : authorization;
    const token = header?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException('Bearer token is required');

    try {
      this.jwks ??= createRemoteJWKSet(new URL(jwksUrl));
      const { payload } = await jwtVerify(token, this.jwks, { issuer });
      if (typeof payload.sub !== 'string' || !payload.sub) {
        throw new UnauthorizedException('Token subject is missing');
      }

      request.authUser = {
        subject: payload.sub,
        ...(typeof payload.email === 'string' && { email: payload.email }),
        ...(typeof payload.name === 'string' && { name: payload.name }),
      };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Neon Auth token is invalid or expired');
    }
  }
}
