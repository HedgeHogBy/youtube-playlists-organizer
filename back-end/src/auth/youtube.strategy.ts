import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
// We use require since typings failed
const Strategy = require('passport-youtube-v3').Strategy;
import { AuthService } from './auth.service';

@Injectable()
export class YoutubeStrategy extends PassportStrategy(Strategy, 'youtube') {
  constructor(private authService: AuthService) {
    super({
      clientID: process.env.YOUTUBE_CLIENT_ID,
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET,
      callbackURL: 'http://localhost:3001/auth/youtube/callback',
      scope: ['profile', 'email', 'https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/youtube.force-ssl']
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any, done: Function) {
    try {
      const user = await this.authService.validateUser(profile, accessToken, refreshToken);
      done(null, user);
    } catch (err) {
      done(err, false);
    }
  }
}
