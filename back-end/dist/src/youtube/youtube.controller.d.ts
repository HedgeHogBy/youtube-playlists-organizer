import { YoutubeService } from './youtube.service';
import type { Request } from 'express';
export declare class YoutubeController {
    private readonly youtubeService;
    constructor(youtubeService: YoutubeService);
    getPlaylists(req: Request): Promise<import("../types").Playlist[]>;
    getPlaylistVideos(req: Request, playlistId: string): Promise<import("../types").Video[]>;
    createPlaylist(req: Request, title: string): Promise<import("../types").Playlist>;
    addVideoToPlaylist(req: Request, playlistId: string, videoId: string): Promise<string>;
    removeVideoFromPlaylist(req: Request, playlistItemId: string): Promise<void>;
}
