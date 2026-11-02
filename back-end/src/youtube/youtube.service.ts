import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as youtubeApi from './youtube.api';
import type { AppError, Playlist, Video } from '../types';

@Injectable()
export class YoutubeService {
  constructor(private prisma: PrismaService) {}

  private async getAccessToken(
    userId: string,
    sessionAccessToken?: string,
  ): Promise<string> {
    if (sessionAccessToken && sessionAccessToken.trim().length > 0) {
      return sessionAccessToken;
    }

    if (!userId) {
      throw new UnauthorizedException(
        'User does not have a connected YouTube account.',
      );
    }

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

  async getPlaylists(
    userId: string,
    sessionAccessToken?: string,
  ): Promise<Playlist[]> {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.getPlaylists(token);
  }

  async getPlaylistVideos(
    userId: string,
    playlistId: string,
    sessionAccessToken?: string,
  ): Promise<Video[]> {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.getPlaylistVideos(token, playlistId);
  }

  async createPlaylist(
    userId: string,
    title: string,
    sessionAccessToken?: string,
  ): Promise<Playlist> {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.createPlaylist(token, title); // Safe casting for simplicity
  }

  async addVideoToPlaylist(
    userId: string,
    playlistId: string,
    videoId: string,
    sessionAccessToken?: string,
  ): Promise<string> {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.addVideoToPlaylist(token, playlistId, videoId);
  }

  async removeVideoFromPlaylist(
    userId: string,
    playlistItemId: string,
    sessionAccessToken?: string,
  ): Promise<void> {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.removeVideoFromPlaylist(token, playlistItemId);
  }

  async addVideosToPlaylist(
    userId: string,
    playlistId: string,
    videoIds: string[],
    sessionAccessToken?: string,
  ): Promise<
    Array<{ videoId: string; playlistItemId?: string; error?: AppError }>
  > {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.addVideosToPlaylist(token, playlistId, videoIds);
  }

  async removeVideosFromPlaylist(
    userId: string,
    playlistItemIds: string[],
    sessionAccessToken?: string,
  ): Promise<
    Array<{ playlistItemId: string; success: boolean; error?: AppError }>
  > {
    const token = await this.getAccessToken(userId, sessionAccessToken);
    return youtubeApi.removeVideosFromPlaylist(token, playlistItemIds);
  }
}
