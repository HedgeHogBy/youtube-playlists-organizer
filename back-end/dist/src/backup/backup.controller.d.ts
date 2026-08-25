import { BackupService } from './backup.service';
import type { Request } from 'express';
import type { VideoMetadata } from '../types';
export declare class BackupController {
    private readonly backupService;
    constructor(backupService: BackupService);
    createSnapshot(req: Request, playlistId: string, videos: VideoMetadata[]): Promise<import("../types").PlaylistSnapshot>;
    getSnapshots(req: Request, playlistId: string): Promise<import("../types").PlaylistSnapshot[]>;
    getSnapshot(req: Request, snapshotId: string): Promise<import("../types").PlaylistSnapshot>;
    deleteSnapshot(req: Request, snapshotId: string): Promise<void>;
}
