import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as youtubeApi from './youtube.api';
import type { AppError, Playlist, Video } from '../types';

@Injectable()
export class YoutubeService {
  constructor(private prisma: PrismaService) {}

  private async getAccessToken(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { accessToken: true },
    });
    if (!user || !user.accessToken) {
      throw new UnauthorizedException(
        'User does not have a connected YouTube account.',
      );
    }
    return user.accessToken;
  }

  async getPlaylists(userId: string): Promise<Playlist[]> {
    const token = await this.getAccessToken(userId);
    return youtubeApi.getPlaylists(token);
  }

  async getPlaylistVideos(
    userId: string,
    playlistId: string,
  ): Promise<Video[]> {
    const token = await this.getAccessToken(userId);
    return youtubeApi.getPlaylistVideos(token, playlistId);
  }

  async createPlaylist(userId: string, title: string): Promise<Playlist> {
    const token = await this.getAccessToken(userId);
    return youtubeApi.createPlaylist(token, title); // Safe casting for simplicity
  }

  async addVideoToPlaylist(
    userId: string,
    playlistId: string,
    videoId: string,
  ): Promise<string> {
    const token = await this.getAccessToken(userId);
    return youtubeApi.addVideoToPlaylist(token, playlistId, videoId);
  }

  async removeVideoFromPlaylist(
    userId: string,
    playlistItemId: string,
  ): Promise<void> {
    const token = await this.getAccessToken(userId);
    return youtubeApi.removeVideoFromPlaylist(token, playlistItemId);
  }

  async addVideosToPlaylist(
    userId: string,
    playlistId: string,
    videoIds: string[],
  ): Promise<
    Array<{ videoId: string; playlistItemId?: string; error?: AppError }>
  > {
    const token = await this.getAccessToken(userId);
    return youtubeApi.addVideosToPlaylist(token, playlistId, videoIds);
  }

  async removeVideosFromPlaylist(
    userId: string,
    playlistItemIds: string[],
  ): Promise<
    Array<{ playlistItemId: string; success: boolean; error?: AppError }>
  > {
    const token = await this.getAccessToken(userId);
    return youtubeApi.removeVideosFromPlaylist(token, playlistItemIds);
  }
}
