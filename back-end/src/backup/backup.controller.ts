import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { BackupService } from './backup.service';
import type { Request } from 'express';
import type { VideoMetadata } from '../types';

@Controller('api/backup')
@UseGuards(AuthGuard('jwt'))
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Post(':playlistId')
  async createSnapshot(
    @Req() req: Request,
    @Param('playlistId') playlistId: string,
    @Body('videos') videos: VideoMetadata[],
  ) {
    const userId = (req.user as any).id;
    return this.backupService.createSnapshot(userId, playlistId, videos);
  }

  @Get(':playlistId')
  async getSnapshots(
    @Req() req: Request,
    @Param('playlistId') playlistId: string,
  ) {
    const userId = (req.user as any).id;
    return this.backupService.getSnapshots(userId, playlistId);
  }

  @Get('snapshot/:snapshotId')
  async getSnapshot(
    @Req() req: Request,
    @Param('snapshotId') snapshotId: string,
  ) {
    const userId = (req.user as any).id;
    return this.backupService.getSnapshot(userId, snapshotId);
  }

  @Delete('snapshot/:snapshotId')
  async deleteSnapshot(
    @Req() req: Request,
    @Param('snapshotId') snapshotId: string,
  ) {
    const userId = (req.user as any).id;
    return this.backupService.deleteSnapshot(userId, snapshotId);
  }
}
