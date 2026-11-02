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
import { BackupService, type SnapshotVideoEntry } from './backup.service';
import type { AuthenticatedRequest } from '../auth/auth.types';

@Controller('api/backup')
@UseGuards(AuthGuard('jwt'))
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Post(':playlistId')
  async createSnapshot(
    @Req() req: AuthenticatedRequest,
    @Param('playlistId') playlistId: string,
    @Body('videos') videos: SnapshotVideoEntry[],
  ) {
    const userId = req.user?.id ?? '';
    return this.backupService.createSnapshot(userId, playlistId, videos);
  }

  @Get(':playlistId')
  async getSnapshots(
    @Req() req: AuthenticatedRequest,
    @Param('playlistId') playlistId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.backupService.getSnapshots(userId, playlistId);
  }

  @Get('snapshot/:snapshotId')
  async getSnapshot(
    @Req() req: AuthenticatedRequest,
    @Param('snapshotId') snapshotId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.backupService.getSnapshot(userId, snapshotId);
  }

  @Delete('snapshot/:snapshotId')
  async deleteSnapshot(
    @Req() req: AuthenticatedRequest,
    @Param('snapshotId') snapshotId: string,
  ) {
    const userId = req.user?.id ?? '';
    return this.backupService.deleteSnapshot(userId, snapshotId);
  }
}
