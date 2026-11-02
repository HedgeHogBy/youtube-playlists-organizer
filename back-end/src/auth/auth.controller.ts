import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './auth.types';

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
    const user = req.user;
    if (!user) {
      return res.redirect('http://localhost:3000/auth/error'); // Frontend URL
    }

    const { accessToken } = this.authService.login(user);

    res.cookie('SessionToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    return res.redirect('http://localhost:3000/dashboard'); // Redirect to frontend dashboard
  }

  @Get('session')
  @UseGuards(AuthGuard('jwt'))
  async getSession(@Req() req: Request) {
    return { user: req.user };
  }

  @Get('logout')
  @UseGuards(AuthGuard('jwt'))
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = req.user as AuthenticatedUser | undefined;
    if (user?.id) {
      await this.authService.logout(user.id);
    }
    res.clearCookie('SessionToken');
    return res.redirect('http://localhost:3000/');
  }
}
