"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateExecutionId = generateExecutionId;
exports.createExecutionState = createExecutionState;
exports.createRetryExecutionState = createRetryExecutionState;
exports.saveExecutionState = saveExecutionState;
exports.getExecutionState = getExecutionState;
exports.clearExecutionState = clearExecutionState;
exports.markOperationCompleted = markOperationCompleted;
exports.updateExecutionStatus = updateExecutionStatus;
exports.canResumeExecution = canResumeExecution;
exports.getNextPendingOperation = getNextPendingOperation;
exports.getRemainingOperationsCount = getRemainingOperationsCount;
exports.getCompletedOperationsCount = getCompletedOperationsCount;
exports.getExecutionProgress = getExecutionProgress;
exports.resumeExecution = resumeExecution;
exports.isValidExecutionState = isValidExecutionState;
const types_1 = require("../types");
const youtube_api_1 = require("../youtube/youtube.api");
const EXECUTION_STATE_STORAGE_KEY = 'youtube-organizer-execution-state';
function generateExecutionId() {
    return `exec-${Date.now()}-${crypto.randomUUID()}`;
}
function createExecutionState(categories, sourcePlaylistItemIds) {
    const executionId = generateExecutionId();
    const pendingOperations = [];
    for (const category of categories) {
        if (!category.matchingPlaylistId) {
            pendingOperations.push({
                type: 'create_playlist',
                categoryId: category.id,
            });
        }
        for (const videoId of category.videoIds) {
            pendingOperations.push({
                type: 'add_video',
                categoryId: category.id,
                playlistId: category.matchingPlaylistId,
                videoId,
            });
        }
    }
    if (sourcePlaylistItemIds && sourcePlaylistItemIds.length > 0) {
        for (const playlistItemId of sourcePlaylistItemIds) {
            pendingOperations.push({
                type: 'remove_video',
                videoId: playlistItemId,
            });
        }
    }
    return {
        executionId,
        status: 'in_progress',
        completedOperations: [],
        pendingOperations,
        lastSuccessfulIndex: -1,
    };
}
function createRetryExecutionState(state, failedOps, categories) {
    const pendingOperations = [];
    for (const failedOp of failedOps) {
        const operationStr = failedOp.operation;
        let opType = null;
        let videoId;
        let categoryName;
        if (operationStr === 'create_playlist') {
            opType = 'create_playlist';
        }
        else if (operationStr.startsWith('Create/populate playlist: ')) {
            opType = 'create_playlist';
            categoryName = operationStr.substring('Create/populate playlist: '.length);
        }
        else if (operationStr.startsWith('add_video: ')) {
            opType = 'add_video';
            videoId = operationStr.substring('add_video: '.length);
        }
        else if (operationStr.startsWith('Add video ') &&
            operationStr.includes(' to ')) {
            opType = 'add_video';
            const match = operationStr.match(/^Add video (.+?) to (.+)$/);
            if (match) {
                videoId = match[1];
                categoryName = match[2];
            }
        }
        else if (operationStr.startsWith('remove_video: ')) {
            opType = 'remove_video';
            videoId = operationStr.substring('remove_video: '.length);
        }
        else if (operationStr === 'Remove video from source playlist' ||
            operationStr === 'Remove videos from source playlist') {
            opType = 'remove_video';
        }
        if (!opType) {
            continue;
        }
        const matchingPending = state.pendingOperations.find((op) => op.type === opType && (videoId ? op.videoId === videoId : true));
        if (matchingPending) {
            pendingOperations.push({ ...matchingPending });
            continue;
        }
        switch (opType) {
            case 'create_playlist': {
                let categoryId;
                if (categoryName && categories) {
                    categoryId = categories.find((c) => c.name.toLowerCase() === categoryName.toLowerCase())?.id;
                }
                if (!categoryId && categories) {
                    categoryId = categories.find((c) => !state.completedOperations.some((op) => op.type === 'create_playlist' &&
                        op.playlistId === c.matchingPlaylistId))?.id;
                }
                pendingOperations.push({
                    type: 'create_playlist',
                    categoryId,
                });
                break;
            }
            case 'add_video': {
                let categoryId;
                let playlistId;
                if (categories && videoId) {
                    const category = categories.find((c) => c.videoIds.includes(videoId));
                    if (category) {
                        categoryId = category.id;
                        playlistId = category.matchingPlaylistId;
                        if (!playlistId) {
                            const completedAdd = state.completedOperations.find((op) => op.type === 'add_video' &&
                                op.playlistId &&
                                category.videoIds.includes(op.videoId || ''));
                            playlistId = completedAdd?.playlistId;
                            if (!playlistId) {
                                const completedCreate = state.completedOperations.find((op) => op.type === 'create_playlist');
                                playlistId = completedCreate?.playlistId;
                            }
                        }
                    }
                }
                pendingOperations.push({
                    type: 'add_video',
                    categoryId,
                    playlistId,
                    videoId,
                });
                break;
            }
            case 'remove_video': {
                pendingOperations.push({
                    type: 'remove_video',
                    videoId,
                });
                break;
            }
        }
    }
    return {
        executionId: state.executionId,
        status: 'in_progress',
        completedOperations: [...state.completedOperations],
        pendingOperations,
        lastSuccessfulIndex: state.lastSuccessfulIndex,
    };
}
function saveExecutionState(state) {
    if (typeof window === 'undefined' || !window.localStorage) {
        return;
    }
    try {
        const serialized = JSON.stringify(state);
        window.localStorage.setItem(EXECUTION_STATE_STORAGE_KEY, serialized);
    }
    catch (error) {
        console.error('Failed to save execution state:', error);
    }
}
function getExecutionState(executionId) {
    if (typeof window === 'undefined' || !window.localStorage) {
        return null;
    }
    try {
        const serialized = window.localStorage.getItem(EXECUTION_STATE_STORAGE_KEY);
        if (!serialized) {
            return null;
        }
        const state = JSON.parse(serialized);
        if (executionId && state.executionId !== executionId) {
            return null;
        }
        return state;
    }
    catch (error) {
        console.error('Failed to retrieve execution state:', error);
        return null;
    }
}
function clearExecutionState(executionId) {
    if (typeof window === 'undefined' || !window.localStorage) {
        return;
    }
    try {
        if (executionId) {
            const current = getExecutionState();
            if (current && current.executionId !== executionId) {
                return;
            }
        }
        window.localStorage.removeItem(EXECUTION_STATE_STORAGE_KEY);
    }
    catch (error) {
        console.error('Failed to clear execution state:', error);
    }
}
function markOperationCompleted(state, operationIndex, playlistId) {
    if (operationIndex < 0 || operationIndex >= state.pendingOperations.length) {
        return state;
    }
    const operation = state.pendingOperations[operationIndex];
    const completedOperation = {
        type: operation.type,
        playlistId: playlistId || operation.playlistId || '',
        videoId: operation.videoId,
        timestamp: new Date().toISOString(),
    };
    const newPendingOperations = state.pendingOperations.filter((_, index) => index !== operationIndex);
    if (operation.type === 'create_playlist' &&
        playlistId &&
        operation.categoryId) {
        for (let i = 0; i < newPendingOperations.length; i++) {
            const pending = newPendingOperations[i];
            if (pending.type === 'add_video' &&
                pending.categoryId === operation.categoryId &&
                !pending.playlistId) {
                newPendingOperations[i] = {
                    ...pending,
                    playlistId,
                };
            }
        }
    }
    return {
        ...state,
        completedOperations: [...state.completedOperations, completedOperation],
        pendingOperations: newPendingOperations,
        lastSuccessfulIndex: state.lastSuccessfulIndex + 1,
    };
}
function updateExecutionStatus(state, status) {
    return {
        ...state,
        status,
    };
}
function canResumeExecution(state) {
    if (!state) {
        return false;
    }
    return ((state.status === 'paused' || state.status === 'in_progress') &&
        state.pendingOperations.length > 0);
}
function getNextPendingOperation(state) {
    if (state.pendingOperations.length === 0) {
        return null;
    }
    return state.pendingOperations[0];
}
function getRemainingOperationsCount(state) {
    return state.pendingOperations.length;
}
function getCompletedOperationsCount(state) {
    return state.completedOperations.length;
}
function getExecutionProgress(state) {
    const total = state.completedOperations.length + state.pendingOperations.length;
    if (total === 0) {
        return 100;
    }
    return Math.round((state.completedOperations.length / total) * 100);
}
async function resumeExecution(state, accessToken, categories, options = {}) {
    const { onTokenRefresh, onProgress, onOperationError, stopOnError = false, } = options;
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const playlistMap = new Map();
    const pendingPlaylistToCategories = new Map();
    for (const p of state.pendingOperations) {
        if (p.type === 'add_video' && p.playlistId && p.categoryId) {
            let catSet = pendingPlaylistToCategories.get(p.playlistId);
            if (!catSet) {
                catSet = new Set();
                pendingPlaylistToCategories.set(p.playlistId, catSet);
            }
            catSet.add(p.categoryId);
        }
    }
    const completedPlaylistHasAddVideo = new Set();
    for (const p of state.completedOperations) {
        if (p.type === 'add_video' && p.playlistId) {
            completedPlaylistHasAddVideo.add(p.playlistId);
        }
    }
    for (const completed of state.completedOperations) {
        if (completed.type === 'create_playlist' && completed.playlistId) {
            const pendingCats = pendingPlaylistToCategories.get(completed.playlistId);
            const hasCompleted = completedPlaylistHasAddVideo.has(completed.playlistId);
            let category;
            if (hasCompleted && categories.length > 0) {
                category = categories[0];
            }
            else if (pendingCats && pendingCats.size > 0) {
                category = categories.find((c) => pendingCats.has(c.id));
            }
            if (category) {
                playlistMap.set(category.id, {
                    playlistId: completed.playlistId,
                    playlistUrl: `https://www.youtube.com/playlist?list=${completed.playlistId}`,
                    categoryName: category.name,
                });
            }
        }
    }
    const failedOperations = [];
    let removedFromSource = 0;
    let currentState = { ...state, status: 'in_progress' };
    saveExecutionState(currentState);
    const totalOperations = currentState.completedOperations.length +
        currentState.pendingOperations.length;
    while (currentState.pendingOperations.length > 0) {
        const operation = currentState.pendingOperations[0];
        if (onProgress) {
            onProgress(currentState.completedOperations.length, totalOperations, operation);
        }
        try {
            let playlistId;
            switch (operation.type) {
                case 'create_playlist': {
                    const category = operation.categoryId
                        ? categoryMap.get(operation.categoryId)
                        : null;
                    if (!category) {
                        throw {
                            code: types_1.ErrorCodes.NETWORK_ERROR,
                            message: `Category not found: ${operation.categoryId}`,
                            userMessage: 'Failed to find category for playlist creation.',
                            retryable: false,
                        };
                    }
                    if (category.matchingPlaylistId) {
                        playlistId = category.matchingPlaylistId;
                    }
                    else {
                        const playlist = await (0, youtube_api_1.createPlaylist)(accessToken, category.name, {
                            onTokenRefresh,
                        });
                        playlistId = playlist.id;
                    }
                    playlistMap.set(category.id, {
                        playlistId,
                        playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
                        categoryName: category.name,
                    });
                    break;
                }
                case 'add_video': {
                    playlistId = operation.playlistId;
                    if (!playlistId && operation.categoryId) {
                        const playlistInfo = playlistMap.get(operation.categoryId);
                        playlistId = playlistInfo?.playlistId;
                    }
                    if (!playlistId) {
                        throw {
                            code: types_1.ErrorCodes.NETWORK_ERROR,
                            message: `Playlist ID not found for video: ${operation.videoId}`,
                            userMessage: 'Failed to find playlist for video addition.',
                            retryable: false,
                        };
                    }
                    if (!operation.videoId) {
                        throw {
                            code: types_1.ErrorCodes.NETWORK_ERROR,
                            message: 'Video ID is required for add_video operation',
                            userMessage: 'Failed to add video - no video ID provided.',
                            retryable: false,
                        };
                    }
                    await (0, youtube_api_1.addVideoToPlaylist)(accessToken, playlistId, operation.videoId, {
                        onTokenRefresh,
                    });
                    break;
                }
                case 'remove_video': {
                    if (!operation.videoId) {
                        throw {
                            code: types_1.ErrorCodes.NETWORK_ERROR,
                            message: 'Playlist item ID is required for remove_video operation',
                            userMessage: 'Failed to remove video - no playlist item ID provided.',
                            retryable: false,
                        };
                    }
                    await (0, youtube_api_1.removeVideoFromPlaylist)(accessToken, operation.videoId, {
                        onTokenRefresh,
                    });
                    removedFromSource++;
                    break;
                }
            }
            currentState = markOperationCompleted(currentState, 0, playlistId);
            saveExecutionState(currentState);
        }
        catch (error) {
            const appError = isAppError(error)
                ? error
                : {
                    code: types_1.ErrorCodes.NETWORK_ERROR,
                    message: error instanceof Error ? error.message : 'Unknown error',
                    userMessage: 'An unexpected error occurred.',
                    retryable: true,
                };
            failedOperations.push({
                operation: `${operation.type}${operation.videoId ? `: ${operation.videoId}` : ''}`,
                error: appError.userMessage,
                retryable: appError.retryable,
            });
            if (onOperationError) {
                onOperationError(operation, appError);
            }
            if (stopOnError) {
                currentState = updateExecutionStatus(currentState, 'paused');
                saveExecutionState(currentState);
                break;
            }
            else {
                currentState = {
                    ...currentState,
                    pendingOperations: currentState.pendingOperations.slice(1),
                };
                saveExecutionState(currentState);
            }
        }
    }
    const finalStatus = currentState.pendingOperations.length === 0
        ? failedOperations.length > 0
            ? 'completed'
            : 'completed'
        : 'paused';
    currentState = updateExecutionStatus(currentState, finalStatus);
    saveExecutionState(currentState);
    const createdPlaylists = [];
    const playlistMapEntries = Array.from(playlistMap.entries());
    for (const [categoryId, playlistInfo] of playlistMapEntries) {
        const category = categoryMap.get(categoryId);
        if (category) {
            const videosAdded = currentState.completedOperations.filter((op) => op.type === 'add_video' && op.playlistId === playlistInfo.playlistId).length;
            createdPlaylists.push({
                categoryName: playlistInfo.categoryName,
                playlistId: playlistInfo.playlistId,
                playlistUrl: playlistInfo.playlistUrl,
                videosAdded,
            });
        }
    }
    const result = {
        createdPlaylists,
        failedOperations,
        removedFromSource,
    };
    if (finalStatus === 'completed' && failedOperations.length === 0) {
        clearExecutionState(currentState.executionId);
    }
    return {
        state: currentState,
        result,
        success: finalStatus === 'completed' && failedOperations.length === 0,
    };
}
function isAppError(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        'message' in error &&
        'userMessage' in error &&
        'retryable' in error);
}
function isValidExecutionState(state) {
    if (!state || typeof state !== 'object') {
        return false;
    }
    const s = state;
    if (typeof s.executionId !== 'string' || s.executionId.length === 0) {
        return false;
    }
    if (!['in_progress', 'paused', 'completed', 'failed'].includes(s.status)) {
        return false;
    }
    if (!Array.isArray(s.completedOperations)) {
        return false;
    }
    if (!Array.isArray(s.pendingOperations)) {
        return false;
    }
    if (typeof s.lastSuccessfulIndex !== 'number') {
        return false;
    }
    for (const op of s.completedOperations) {
        if (!isValidCompletedOperation(op)) {
            return false;
        }
    }
    for (const op of s.pendingOperations) {
        if (!isValidPendingOperation(op)) {
            return false;
        }
    }
    return true;
}
function isValidCompletedOperation(op) {
    if (!op || typeof op !== 'object') {
        return false;
    }
    const o = op;
    if (!['create_playlist', 'add_video', 'remove_video'].includes(o.type)) {
        return false;
    }
    if (typeof o.playlistId !== 'string') {
        return false;
    }
    if (typeof o.timestamp !== 'string') {
        return false;
    }
    if (o.videoId !== undefined && typeof o.videoId !== 'string') {
        return false;
    }
    return true;
}
function isValidPendingOperation(op) {
    if (!op || typeof op !== 'object') {
        return false;
    }
    const o = op;
    if (!['create_playlist', 'add_video', 'remove_video'].includes(o.type)) {
        return false;
    }
    if (o.categoryId !== undefined && typeof o.categoryId !== 'string') {
        return false;
    }
    if (o.playlistId !== undefined && typeof o.playlistId !== 'string') {
        return false;
    }
    if (o.videoId !== undefined && typeof o.videoId !== 'string') {
        return false;
    }
    return true;
}
//# sourceMappingURL=execution.api.js.map