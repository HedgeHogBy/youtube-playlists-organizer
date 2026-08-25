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
exports.CacheService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma.service");
const backup_api_1 = require("../backup/backup.api");
let CacheService = class CacheService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    generateContentHash(videos) {
        return (0, backup_api_1.generateContentHashFromVideos)(videos);
    }
    async getCachedAnalysis(userId, playlistId, contentHash) {
        const cache = await this.prisma.analysisCache.findUnique({
            where: { playlistId },
        });
        if (!cache || cache.userId !== userId) {
            return null;
        }
        if (Date.now() > cache.expiresAt.getTime() ||
            cache.contentHash !== contentHash) {
            return null;
        }
        return cache;
    }
    async setCachedAnalysis(userId, playlistId, contentHash, categories) {
        const expiresAt = new Date(Date.now() + backup_api_1.CACHE_EXPIRATION_MS);
        await this.prisma.analysisCache.upsert({
            where: { playlistId },
            update: {
                userId,
                contentHash,
                categories: categories,
                expiresAt,
                cachedAt: new Date(),
            },
            create: {
                playlistId,
                userId,
                contentHash,
                categories: categories,
                expiresAt,
            },
        });
    }
    async removeCachedAnalysis(userId, playlistId) {
        await this.prisma.analysisCache.deleteMany({
            where: { playlistId, userId },
        });
    }
};
exports.CacheService = CacheService;
exports.CacheService = CacheService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CacheService);
//# sourceMappingURL=cache.service.js.map