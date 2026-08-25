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
exports.ExecutionController = void 0;
const common_1 = require("@nestjs/common");
const passport_1 = require("@nestjs/passport");
const execution_service_1 = require("./execution.service");
let ExecutionController = class ExecutionController {
    executionService;
    constructor(executionService) {
        this.executionService = executionService;
    }
    async saveExecutionState(req, state) {
        const userId = req.user.id;
        await this.executionService.saveExecutionState(userId, state);
        return { success: true };
    }
    async getExecutionState(req, executionId) {
        const userId = req.user.id;
        return this.executionService.getExecutionState(userId, executionId);
    }
    async clearExecutionState(req, executionId) {
        const userId = req.user.id;
        await this.executionService.clearExecutionState(userId, executionId);
        return { success: true };
    }
    async getActiveExecution(req) {
        const userId = req.user.id;
        const executionId = await this.executionService.hasActiveExecution(userId);
        return { executionId };
    }
};
exports.ExecutionController = ExecutionController;
__decorate([
    (0, common_1.Post)('state'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)('state')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ExecutionController.prototype, "saveExecutionState", null);
__decorate([
    (0, common_1.Get)('state/:executionId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('executionId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExecutionController.prototype, "getExecutionState", null);
__decorate([
    (0, common_1.Delete)('state/:executionId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('executionId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], ExecutionController.prototype, "clearExecutionState", null);
__decorate([
    (0, common_1.Get)('active'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ExecutionController.prototype, "getActiveExecution", null);
exports.ExecutionController = ExecutionController = __decorate([
    (0, common_1.Controller)('api/execution'),
    (0, common_1.UseGuards)((0, passport_1.AuthGuard)('jwt')),
    __metadata("design:paramtypes", [execution_service_1.ExecutionService])
], ExecutionController);
//# sourceMappingURL=execution.controller.js.map