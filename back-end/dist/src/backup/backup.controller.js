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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupController = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const backup_service_1 = require("./backup.service");
let BackupController = class BackupController {
    backupService;
    constructor(backupService) {
        this.backupService = backupService;
    }
    async createSnapshot(req, playlistId, videos) {
        const userId = req.user.id;
        return this.backupService.createSnapshot(userId, playlistId, videos);
    }
    async getSnapshots(req, playlistId) {
        const userId = req.user.id;
        return this.backupService.getSnapshots(userId, playlistId);
    }
    async getSnapshot(req, snapshotId) {
        const userId = req.user.id;
        return this.backupService.getSnapshot(userId, snapshotId);
    }
    async deleteSnapshot(req, snapshotId) {
        const userId = req.user.id;
        return this.backupService.deleteSnapshot(userId, snapshotId);
    }
};
exports.BackupController = BackupController;
__decorate([
    (0, common_1.Post)(':playlistId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('playlistId')),
    __param(2, (0, common_1.Body)('videos')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Array]),
    __metadata("design:returntype", Promise)
], BackupController.prototype, "createSnapshot", null);
__decorate([
    (0, common_1.Get)(':playlistId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('playlistId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], BackupController.prototype, "getSnapshots", null);
__decorate([
    (0, common_1.Get)('snapshot/:snapshotId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('snapshotId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], BackupController.prototype, "getSnapshot", null);
__decorate([
    (0, common_1.Delete)('snapshot/:snapshotId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('snapshotId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], BackupController.prototype, "deleteSnapshot", null);
exports.BackupController = BackupController = __decorate([
    (0, common_1.Controller)('api/backup'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('jwt')),
    __metadata("design:paramtypes", [backup_service_1.BackupService])
], BackupController);
//# sourceMappingURL=backup.controller.js.map