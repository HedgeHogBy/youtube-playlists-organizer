import { PrismaService } from '../prisma.service';
import type { PlaylistSnapshot } from '../types';
export declare class BackupService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    createSnapshot(userId: string, playlistId: string, videos: any[], playlistTitle?: string): Promise<PlaylistSnapshot>;
    getSnapshots(userId: string, playlistId: string): Promise<PlaylistSnapshot[]>;
    getSnapshot(userId: string, snapshotId: string): Promise<PlaylistSnapshot>;
    deleteSnapshot(userId: string, snapshotId: string): Promise<void>;
}
