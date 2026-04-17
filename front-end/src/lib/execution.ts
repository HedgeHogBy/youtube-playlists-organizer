import type { ExecutionState, PendingOperation } from './types';

export function createExecutionState(_videosCount: number): ExecutionState {
  return {
    executionId: `exec_${Date.now()}`,
    status: 'paused',
    completedOperations: [],
    pendingOperations: [],
    lastSuccessfulIndex: -1,
  };
}

export function generateExecutionOperations(
  _videosCount: number,
  _categoryCount?: number,
): PendingOperation[] {
  return []; // Placeholder for UI
}

export function getExecutionProgress(state: ExecutionState): number {
  const total =
    state.completedOperations.length + state.pendingOperations.length;
  if (total === 0) return 0;
  return Math.round((state.completedOperations.length / total) * 100);
}

export function getCompletedOperationsCount(state: ExecutionState): number {
  return state.completedOperations.length;
}

export function getRemainingOperationsCount(state: ExecutionState): number {
  return state.pendingOperations.length;
}
