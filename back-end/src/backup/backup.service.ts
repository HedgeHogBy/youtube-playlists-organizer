import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { PlaylistSnapshot, VideoMetadata } from '../types';

@Injectable()
export class BackupService {
  constructor(private readonly prisma: PrismaService) {}

  async createSnapshot(
    userId: string,
    playlistId: string,
    videos: VideoMetadata[],
  ): Promise<PlaylistSnapshot> {
    const snapshot = await this.prisma.playlistSnapshot.create({
      data: {
        userId,
        playlistId,
        videos: videos as any,
      },
    });

    return {
      id: snapshot.id,
      playlistId: snapshot.playlistId,
      timestamp: snapshot.createdAt.toISOString(),
      videos: snapshot.videos as unknown as VideoMetadata[],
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
      id: s.id,
      playlistId: s.playlistId,
      timestamp: s.createdAt.toISOString(),
      videos: s.videos as unknown as VideoMetadata[],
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
      id: snapshot.id,
      playlistId: snapshot.playlistId,
      timestamp: snapshot.createdAt.toISOString(),
      videos: snapshot.videos as unknown as VideoMetadata[],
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
