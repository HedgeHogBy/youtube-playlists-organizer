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
exports.LlmController = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const llm_service_1 = require("./llm.service");
let LlmController = class LlmController {
    llmService;
    constructor(llmService) {
        this.llmService = llmService;
    }
    async categorize(req, videos, apiKey, providerId, config, existingPlaylists) {
        return this.llmService.categorizeVideos(videos, {
            apiKey,
            providerId,
            config,
            existingPlaylists,
        });
    }
    async estimateTokens(req, videos) {
        return { estimatedTokens: 0, cost: 0 };
    }
};
exports.LlmController = LlmController;
__decorate([
    (0, common_1.Post)('categorize'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)('videos')),
    __param(2, (0, common_1.Body)('apiKey')),
    __param(3, (0, common_1.Body)('providerId')),
    __param(4, (0, common_1.Body)('config')),
    __param(5, (0, common_1.Body)('existingPlaylists')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Array, String, String, Object, Array]),
    __metadata("design:returntype", Promise)
], LlmController.prototype, "categorize", null);
__decorate([
    (0, common_1.Post)('estimate'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)('videos')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Array]),
    __metadata("design:returntype", Promise)
], LlmController.prototype, "estimateTokens", null);
exports.LlmController = LlmController = __decorate([
    (0, common_1.Controller)('api/llm'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('jwt')),
    __metadata("design:paramtypes", [llm_service_1.LlmService])
], LlmController);
//# sourceMappingURL=llm.controller.js.map