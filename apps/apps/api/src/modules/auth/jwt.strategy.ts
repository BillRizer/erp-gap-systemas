import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import type { Configuration } from '../../config';
import { ACCESS_TOKEN_COOKIE } from './constants';
import type { JwtPayload } from './auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService<Configuration>) {
    const secret = config.get('jwt.secret', { infer: true });
    if (!secret) throw new Error('JWT_SECRET not set');
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => req?.cookies?.[ACCESS_TOKEN_COOKIE] ?? null,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  validate(payload: JwtPayload): JwtPayload {
    if (
      !payload.sub ||
      !payload.email ||
      payload.approvalStatus === undefined ||
      payload.approvalStatus === null ||
      (payload.tenantId !== null && payload.tenantId !== undefined && typeof payload.tenantId !== 'string')
    ) {
      throw new UnauthorizedException();
    }
    return {
      ...payload,
      tenantId: payload.tenantId ?? null,
    };
  }
}
