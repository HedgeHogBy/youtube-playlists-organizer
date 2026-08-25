import { PrismaService } from '../prisma.service';
import type { Playlist, Video } from '../types';
export declare class YoutubeService {
    private prisma;
    constructor(prisma: PrismaService);
    private getAccessToken;
    getPlaylists(userId: string): Promise<Playlist[]>;
    getPlaylistVideos(userId: string, playlistId: string): Promise<Video[]>;
    createPlaylist(userId: string, title: string): Promise<Playlist>;
    addVideoToPlaylist(userId: string, playlistId: string, videoId: string): Promise<string>;
    removeVideoFromPlaylist(userId: string, playlistItemId: string): Promise<void>;
    addVideosToPlaylist(userId: string, playlistId: string, videoIds: string[]): Promise<Array<{
        videoId: string;
        playlistItemId?: string;
        error?: any;
    }>>;
    removeVideosFromPlaylist(userId: string, playlistItemIds: string[]): Promise<Array<{
        playlistItemId: string;
        success: boolean;
        error?: any;
    }>>;
}
