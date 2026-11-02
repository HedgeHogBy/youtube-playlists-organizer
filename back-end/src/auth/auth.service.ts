import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';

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
    refreshToken: string,
  ) {
    const { id, emails, displayName, photos } = profile;
    const email = emails?.[0]?.value;
    const picture = photos?.[0]?.value;

    const user = await this.prisma.user.upsert({
      where: { googleId: id },
      update: {
        email,
        name: displayName,
        profilePicture: picture,
        accessToken,
        ...(refreshToken ? { refreshToken } : {}), // only update refreshToken if we got a new one
      },
      create: {
        googleId: id,
        email,
        name: displayName,
        profilePicture: picture,
        accessToken,
        refreshToken,
      },
    });

    return user;
  }

  login(user: { email?: string; id?: string }) {
    const payload = { email: user.email, sub: user.id };
    return {
      accessToken: this.jwtService.sign(payload),
    };
  }

  async logout(_userId: string) {
    // Optionally delete sessions or clear states
  }
}
