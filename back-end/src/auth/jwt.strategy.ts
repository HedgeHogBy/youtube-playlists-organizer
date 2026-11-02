import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { decryptToken } from './token-crypto';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          return (
            (request?.cookies as Record<string, string> | undefined)
              ?.SessionToken ?? null
          );
        },
      ]),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET || 'super-secret-default-key-change-me',
    });
  }

  validate(payload: { sub: string; email?: string; eat?: string }) {
    const accessToken = payload.eat ? decryptToken(payload.eat) : null;
    return {
      id: payload.sub,
      email: payload.email,
      ...(accessToken ? { accessToken } : {}),
    };
  }
}
