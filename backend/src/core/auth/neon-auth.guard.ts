import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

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
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const subject = request.headers['x-neon-auth-user-id'];
    const email = request.headers['x-neon-auth-user-email'];
    const name = request.headers['x-neon-auth-user-name'];
    const userId = Array.isArray(subject) ? subject[0] : subject;

    if (!userId?.trim()) {
      throw new UnauthorizedException('Neon Auth user ID is required');
    }

    request.authUser = {
      subject: userId.trim(),
      ...(typeof email === 'string' && { email }),
      ...(typeof name === 'string' && { name }),
    };
    return true;
  }
}
