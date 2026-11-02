import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { encryptToken } from './token-crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async validateGoogleUser(
    profile: {
      id: string;
      emails?: Array<{ value: string }>;
      displayName?: string;
      photos?: Array<{ value: string }>;
    },
    accessToken: string,
    _refreshToken?: string,
  ) {
    const { id, emails, displayName, photos } = profile;
    const email = emails?.[0]?.value;
    const picture = photos?.[0]?.value;

    // Never persist OAuth tokens in the database (Option 1 stateless encrypted cookie).
    // Clear any legacy stored tokens on login.
    const user = await this.prisma.user.upsert({
      where: { googleId: id },
      update: {
        email,
        name: displayName,
        profilePicture: picture,
        accessToken: null,
        refreshToken: null,
      },
      create: {
        googleId: id,
        email,
        name: displayName,
        profilePicture: picture,
      },
    });

    return {
      ...user,
      accessToken,
    };
  }

  login(user: {
    email?: string | null;
    id?: string;
    accessToken?: string | null;
  }) {
    const encryptedAccessToken = user.accessToken
      ? encryptToken(user.accessToken)
      : undefined;

    const payload = {
      email: user.email,
      sub: user.id,
      ...(encryptedAccessToken ? { eat: encryptedAccessToken } : {}),
    };
    return {
      accessToken: this.jwtService.sign(payload),
    };
  }

  async logout(_userId: string, oauthAccessToken?: string) {
    if (oauthAccessToken) {
      try {
        await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(oauthAccessToken)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          },
        );
      } catch {
        // Best-effort revocation with Google; cookie is cleared regardless.
      }
    }
  }
}
