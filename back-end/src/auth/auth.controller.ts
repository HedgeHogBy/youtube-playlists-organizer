import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './auth.types';

function getFrontendBaseUrl(): string {
  return (process.env.FRONTEND_URL || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
}

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth(@Req() _req: Request) {
    // Initiates the Google OAuth flow
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthRedirect(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const frontendUrl = getFrontendBaseUrl();
    const user = req.user;
    if (!user) {
      return res.redirect(`${frontendUrl}/auth/error`);
    }

    const { accessToken } = this.authService.login(user);

    res.cookie('SessionToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000, // 1 hour matching Google OAuth accessToken lifetime
    });

    return res.redirect(`${frontendUrl}/dashboard`);
  }

  @Get('session')
  @UseGuards(AuthGuard('jwt'))
  async getSession(@Req() req: Request) {
    const user = req.user as AuthenticatedUser | undefined;
    if (!user) {
      return { user: undefined };
    }
    const {
      accessToken: _accessToken,
      refreshToken: _refreshToken,
      ...safeUser
    } = user;
    return { user: safeUser };
  }

  @Get('logout')
  @UseGuards(AuthGuard('jwt'))
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const frontendUrl = getFrontendBaseUrl();
    const user = req.user as AuthenticatedUser | undefined;
    if (user?.id) {
      await this.authService.logout(user.id, user.accessToken);
    }
    res.clearCookie('SessionToken');
    return res.redirect(`${frontendUrl}/`);
  }
}
