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
exports.YoutubeController = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const youtube_service_1 = require("./youtube.service");
let YoutubeController = class YoutubeController {
    youtubeService;
    constructor(youtubeService) {
        this.youtubeService = youtubeService;
    }
    async getPlaylists(req) {
        const userId = req.user.id;
        return this.youtubeService.getPlaylists(userId);
    }
    async getPlaylistVideos(req, playlistId) {
        const userId = req.user.id;
        return this.youtubeService.getPlaylistVideos(userId, playlistId);
    }
    async createPlaylist(req, title) {
        const userId = req.user.id;
        return this.youtubeService.createPlaylist(userId, title);
    }
    async addVideoToPlaylist(req, playlistId, videoId) {
        const userId = req.user.id;
        return this.youtubeService.addVideoToPlaylist(userId, playlistId, videoId);
    }
    async removeVideoFromPlaylist(req, playlistItemId) {
        const userId = req.user.id;
        return this.youtubeService.removeVideoFromPlaylist(userId, playlistItemId);
    }
};
exports.YoutubeController = YoutubeController;
__decorate([
    (0, common_1.Get)('playlists'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], YoutubeController.prototype, "getPlaylists", null);
__decorate([
    (0, common_1.Get)('playlists/:playlistId/videos'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('playlistId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], YoutubeController.prototype, "getPlaylistVideos", null);
__decorate([
    (0, common_1.Post)('playlists'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)('title')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], YoutubeController.prototype, "createPlaylist", null);
__decorate([
    (0, common_1.Post)('playlists/:playlistId/videos'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('playlistId')),
    __param(2, (0, common_1.Body)('videoId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], YoutubeController.prototype, "addVideoToPlaylist", null);
__decorate([
    (0, common_1.Delete)('playlists/videos/:playlistItemId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('playlistItemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], YoutubeController.prototype, "removeVideoFromPlaylist", null);
exports.YoutubeController = YoutubeController = __decorate([
    (0, common_1.Controller)('api/youtube'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('jwt')),
    __metadata("design:paramtypes", [youtube_service_1.YoutubeService])
], YoutubeController);
//# sourceMappingURL=youtube.controller.js.map