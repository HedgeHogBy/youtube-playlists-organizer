import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import type { PlaylistSnapshot } from '../types';

export type SnapshotVideoEntry = PlaylistSnapshot['videos'][number];

@Injectable()
export class BackupService {
  constructor(private readonly prisma: PrismaService) {}

  async createSnapshot(
    userId: string,
    playlistId: string,
    videos: SnapshotVideoEntry[],
    playlistTitle = '',
  ): Promise<PlaylistSnapshot> {
    const snapshot = await this.prisma.playlistSnapshot.create({
      data: {
        userId,
        playlistId,
        videos: videos as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      playlistId: snapshot.playlistId,
      playlistTitle,
      createdAt: snapshot.createdAt.toISOString(),
      videos: (snapshot.videos as unknown as SnapshotVideoEntry[]) || [],
      contentHash: '',
    };
  }

  async getSnapshots(
    userId: string,
    playlistId: string,
  ): Promise<PlaylistSnapshot[]> {
    const snapshots = await this.prisma.playlistSnapshot.findMany({
      where: { userId, playlistId },
      orderBy: { createdAt: 'desc' },
    });

    return snapshots.map((s) => ({
      playlistId: s.playlistId,
      playlistTitle: '',
      createdAt: s.createdAt.toISOString(),
      videos: (s.videos as unknown as SnapshotVideoEntry[]) || [],
      contentHash: '',
    }));
  }

  async getSnapshot(
    userId: string,
    snapshotId: string,
  ): Promise<PlaylistSnapshot> {
    const snapshot = await this.prisma.playlistSnapshot.findUnique({
      where: { id: snapshotId },
    });

    if (!snapshot || snapshot.userId !== userId) {
      throw new NotFoundException('Snapshot not found');
    }

    return {
      playlistId: snapshot.playlistId,
      playlistTitle: '',
      createdAt: snapshot.createdAt.toISOString(),
      videos: (snapshot.videos as unknown as SnapshotVideoEntry[]) || [],
      contentHash: '',
    };
  }

  async deleteSnapshot(userId: string, snapshotId: string): Promise<void> {
    const snapshot = await this.prisma.playlistSnapshot.findUnique({
      where: { id: snapshotId },
    });

    if (snapshot && snapshot.userId === userId) {
      await this.prisma.playlistSnapshot.delete({
        where: { id: snapshotId },
      });
    }
  }
}
