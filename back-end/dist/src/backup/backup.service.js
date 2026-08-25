"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma.service");
let BackupService = class BackupService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async createSnapshot(userId, playlistId, videos, playlistTitle = '') {
        const snapshot = await this.prisma.playlistSnapshot.create({
            data: {
                userId,
                playlistId,
                videos: videos,
            },
        });
        return {
            playlistId: snapshot.playlistId,
            playlistTitle,
            createdAt: snapshot.createdAt.toISOString(),
            videos: snapshot.videos || [],
            contentHash: '',
        };
    }
    async getSnapshots(userId, playlistId) {
        const snapshots = await this.prisma.playlistSnapshot.findMany({
            where: { userId, playlistId },
            orderBy: { createdAt: 'desc' },
        });
        return snapshots.map((s) => ({
            playlistId: s.playlistId,
            playlistTitle: '',
            createdAt: s.createdAt.toISOString(),
            videos: s.videos || [],
            contentHash: '',
        }));
    }
    async getSnapshot(userId, snapshotId) {
        const snapshot = await this.prisma.playlistSnapshot.findUnique({
            where: { id: snapshotId },
        });
        if (!snapshot || snapshot.userId !== userId) {
            throw new common_1.NotFoundException('Snapshot not found');
        }
        return {
            playlistId: snapshot.playlistId,
            playlistTitle: '',
            createdAt: snapshot.createdAt.toISOString(),
            videos: snapshot.videos || [],
            contentHash: '',
        };
    }
    async deleteSnapshot(userId, snapshotId) {
        const snapshot = await this.prisma.playlistSnapshot.findUnique({
            where: { id: snapshotId },
        });
        if (snapshot && snapshot.userId === userId) {
            await this.prisma.playlistSnapshot.delete({
                where: { id: snapshotId },
            });
        }
    }
};
exports.BackupService = BackupService;
exports.BackupService = BackupService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], BackupService);
//# sourceMappingURL=backup.service.js.map