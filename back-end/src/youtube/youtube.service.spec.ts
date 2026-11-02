import { Test, type TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { YoutubeService } from './youtube.service';
import { YoutubeController } from './youtube.controller';
import { PrismaService } from '../prisma.service';
import * as youtubeApi from './youtube.api';

describe('YoutubeService and YoutubeController', () => {
  let service: YoutubeService;
  let controller: YoutubeController;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [YoutubeController],
      providers: [
        YoutubeService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<YoutubeService>(YoutubeService);
    controller = module.get<YoutubeController>(YoutubeController);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(controller).toBeDefined();
  });

  it('throws UnauthorizedException when user is not found or accessToken is missing', async () => {
    mockPrismaService.user.findUnique.mockResolvedValueOnce(null);
    await expect(service.getPlaylists('user-missing')).rejects.toThrow(
      UnauthorizedException,
    );

    mockPrismaService.user.findUnique.mockResolvedValueOnce({
      accessToken: null,
    });
    await expect(service.getPlaylists('user-no-token')).rejects.toThrow(
      'User does not have a connected YouTube account.',
    );

    expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-missing' },
      select: { accessToken: true },
    });
  });

  it('uses sessionAccessToken from decrypted JWT cookie directly without querying MySQL', async () => {
    const req = {
      user: { id: 'user-1', accessToken: 'cookie-access-token' },
    } as unknown as Request;

    const getPlaylistsSpy = jest
      .spyOn(youtubeApi, 'getPlaylists')
      .mockResolvedValueOnce([]);

    const playlists = await controller.getPlaylists(req);
    expect(playlists).toEqual([]);
    expect(getPlaylistsSpy).toHaveBeenCalledWith('cookie-access-token');
    expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
  });

  it('delegates all YouTube operations to youtubeApi with the user access token', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      accessToken: 'yt-access-token',
    });

    const req = { user: { id: 'user-1' } } as unknown as Request;

    const getPlaylistsSpy = jest
      .spyOn(youtubeApi, 'getPlaylists')
      .mockResolvedValueOnce([
        {
          id: 'pl-1',
          title: 'Playlist 1',
          description: '',
          thumbnailUrl: '',
          videoCount: 2,
          updatedAt: '',
          isWatchLater: false,
        },
      ]);
    const playlists = await controller.getPlaylists(req);
    expect(playlists).toHaveLength(1);
    expect(getPlaylistsSpy).toHaveBeenCalledWith('yt-access-token');

    const getPlaylistVideosSpy = jest
      .spyOn(youtubeApi, 'getPlaylistVideos')
      .mockResolvedValueOnce([]);
    const videos = await controller.getPlaylistVideos(req, 'pl-1');
    expect(videos).toEqual([]);
    expect(getPlaylistVideosSpy).toHaveBeenCalledWith(
      'yt-access-token',
      'pl-1',
    );

    const createPlaylistSpy = jest
      .spyOn(youtubeApi, 'createPlaylist')
      .mockResolvedValueOnce({
        id: 'pl-new',
        title: 'New Playlist',
        description: '',
        thumbnailUrl: '',
        videoCount: 0,
        updatedAt: '',
        isWatchLater: false,
      });
    const created = await controller.createPlaylist(req, 'New Playlist');
    expect(created.id).toBe('pl-new');
    expect(createPlaylistSpy).toHaveBeenCalledWith(
      'yt-access-token',
      'New Playlist',
    );

    const addVideoSpy = jest
      .spyOn(youtubeApi, 'addVideoToPlaylist')
      .mockResolvedValueOnce('pli-123');
    const pliId = await controller.addVideoToPlaylist(req, 'pl-1', 'vid-1');
    expect(pliId).toBe('pli-123');
    expect(addVideoSpy).toHaveBeenCalledWith(
      'yt-access-token',
      'pl-1',
      'vid-1',
    );

    const removeVideoSpy = jest
      .spyOn(youtubeApi, 'removeVideoFromPlaylist')
      .mockResolvedValueOnce(undefined);
    await controller.removeVideoFromPlaylist(req, 'pli-123');
    expect(removeVideoSpy).toHaveBeenCalledWith('yt-access-token', 'pli-123');

    const addVideosSpy = jest
      .spyOn(youtubeApi, 'addVideosToPlaylist')
      .mockResolvedValueOnce([{ videoId: 'vid-1', playlistItemId: 'pli-1' }]);
    const batchAdded = await service.addVideosToPlaylist('user-1', 'pl-1', [
      'vid-1',
    ]);
    expect(batchAdded).toEqual([{ videoId: 'vid-1', playlistItemId: 'pli-1' }]);
    expect(addVideosSpy).toHaveBeenCalledWith('yt-access-token', 'pl-1', [
      'vid-1',
    ]);

    const removeVideosSpy = jest
      .spyOn(youtubeApi, 'removeVideosFromPlaylist')
      .mockResolvedValueOnce([{ playlistItemId: 'pli-1', success: true }]);
    const batchRemoved = await service.removeVideosFromPlaylist('user-1', [
      'pli-1',
    ]);
    expect(batchRemoved).toEqual([{ playlistItemId: 'pli-1', success: true }]);
    expect(removeVideosSpy).toHaveBeenCalledWith('yt-access-token', ['pli-1']);
  });
});
