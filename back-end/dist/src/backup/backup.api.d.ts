import type { PlaylistSnapshot, Video, VideoMetadata, Playlist, CategorySuggestion } from '../types';
export declare const CACHE_EXPIRATION_MS: number;
export interface BackupService {
    createSnapshot(accessToken: string, playlistId: string): Promise<PlaylistSnapshot>;
    exportSnapshot(snapshot: PlaylistSnapshot): string;
    importSnapshot(jsonData: string): PlaylistSnapshot;
    validateSnapshot(snapshot: PlaylistSnapshot): {
        valid: boolean;
        errors: string[];
    };
}
export declare function generateContentHash(videoIds: string[]): string;
export declare function generateContentHashFromVideos(videos: Video[]): string;
export interface SnapshotVideoEntry {
    videoId: string;
    playlistItemId: string;
    title: string;
    position: number;
    metadata: VideoMetadata;
}
export declare function createSnapshotVideoEntry(video: Video, position: number): SnapshotVideoEntry;
export declare function createPlaylistSnapshot(playlist: Playlist, videos: Video[], categories?: CategorySuggestion[]): PlaylistSnapshot;
export declare function createPlaylistSnapshotFromData(playlistId: string, playlistTitle: string, videos: Video[], categories?: CategorySuggestion[]): PlaylistSnapshot;
export interface SnapshotValidationResult {
    valid: boolean;
    errors: string[];
}
export declare function validateSnapshot(snapshot: unknown): SnapshotValidationResult;
export declare function exportSnapshot(snapshot: PlaylistSnapshot): string;
export declare function importSnapshot(jsonData: string): PlaylistSnapshot;
export declare function safeImportSnapshot(jsonData: string): {
    snapshot: PlaylistSnapshot | null;
    validation: SnapshotValidationResult;
};
export declare function getSnapshotVideoCount(snapshot: PlaylistSnapshot): number;
export declare function getSnapshotVideoIds(snapshot: PlaylistSnapshot): string[];
export declare function verifySnapshotContentHash(snapshot: PlaylistSnapshot): boolean;
export declare function compareSnapshots(oldSnapshot: PlaylistSnapshot, newSnapshot: PlaylistSnapshot): {
    added: string[];
    removed: string[];
    reordered: boolean;
    unchanged: boolean;
};
