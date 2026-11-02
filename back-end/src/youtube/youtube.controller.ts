import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { YoutubeService } from './youtube.service';
import type { AuthenticatedRequest } from '../auth/auth.types';

@Controller('api/youtube')
@UseGuards(AuthGuard('jwt'))
export class YoutubeController {
  constructor(private readonly youtubeService: YoutubeService) {}

  @Get('playlists')
  async getPlaylists(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id ?? '';
    return this.youtubeService.getPlaylists(userId);
  }

  @Get('playlists/:playlistId/videos')
  async getPlaylistVideos(
    @Req() req: AuthenticatedRequest,
    @Param('playlistId') playlistId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.youtubeService.getPlaylistVideos(userId, playlistId);
  }

  @Post('playlists')
  async createPlaylist(
    @Req() req: AuthenticatedRequest,
    @Body('title') title: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.youtubeService.createPlaylist(userId, title);
  }

  @Post('playlists/:playlistId/videos')
  async addVideoToPlaylist(
    @Req() req: AuthenticatedRequest,
    @Param('playlistId') playlistId: string,
    @Body('videoId') videoId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.youtubeService.addVideoToPlaylist(userId, playlistId, videoId);
  }

  @Delete('playlists/videos/:playlistItemId')
  async removeVideoFromPlaylist(
    @Req() req: AuthenticatedRequest,
    @Param('playlistItemId') playlistItemId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.youtubeService.removeVideoFromPlaylist(userId, playlistItemId);
  }
}
