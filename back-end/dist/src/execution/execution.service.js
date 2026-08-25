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
exports.ExecutionService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma.service");
let ExecutionService = class ExecutionService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async saveExecutionState(userId, state) {
        await this.prisma.executionState.upsert({
            where: { stateId: state.executionId },
            update: {
                userId,
                status: state.status,
                completedOps: state.completedOperations,
                pendingOps: state.pendingOperations,
                lastSuccessful: state.lastSuccessfulIndex,
            },
            create: {
                userId,
                stateId: state.executionId,
                status: state.status,
                completedOps: state.completedOperations,
                pendingOps: state.pendingOperations,
                lastSuccessful: state.lastSuccessfulIndex,
            },
        });
    }
    async getExecutionState(userId, executionId) {
        const state = await this.prisma.executionState.findUnique({
            where: { stateId: executionId },
        });
        if (!state || state.userId !== userId) {
            return null;
        }
        return {
            executionId: state.stateId,
            status: state.status,
            completedOperations: state.completedOps,
            pendingOperations: state.pendingOps,
            lastSuccessfulIndex: state.lastSuccessful,
        };
    }
    async clearExecutionState(userId, executionId) {
        const state = await this.prisma.executionState.findUnique({
            where: { stateId: executionId },
        });
        if (state && state.userId === userId) {
            await this.prisma.executionState.delete({
                where: { stateId: executionId },
            });
        }
    }
    async hasActiveExecution(userId) {
        const active = await this.prisma.executionState.findFirst({
            where: {
                userId,
                status: { in: ['in_progress', 'paused'] },
            },
            orderBy: { updatedAt: 'desc' },
        });
        return active ? active.stateId : null;
    }
};
exports.ExecutionService = ExecutionService;
exports.ExecutionService = ExecutionService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ExecutionService);
//# sourceMappingURL=execution.service.js.map