"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAppError = createAppError;
exports.normalizeError = normalizeError;
exports.isAppError = isAppError;
exports.getUserErrorMessage = getUserErrorMessage;
exports.isRetryableError = isRetryableError;
exports.getRetryDelay = getRetryDelay;
exports.getStatusCodeForError = getStatusCodeForError;
const types_1 = require("./types");
function createAppError(code, message, userMessage, retryable = false, retryAfter) {
    return {
        code,
        message,
        userMessage,
        retryable,
        retryAfter,
    };
}
function normalizeError(error) {
    if (isAppError(error)) {
        return error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
        return createAppError(types_1.ErrorCodes.NETWORK_ERROR, error.message, 'Network connection failed. Please check your internet connection and try again.', true);
    }
    if (isYouTubeAPIError(error)) {
        return handleYouTubeError(error);
    }
    if (error instanceof Error) {
        return createAppError(types_1.ErrorCodes.UNKNOWN_ERROR, error.message, 'An unexpected error occurred. Please try again.', true);
    }
    return createAppError(types_1.ErrorCodes.UNKNOWN_ERROR, String(error), 'An unexpected error occurred. Please try again.', true);
}
function isAppError(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        'message' in error &&
        'userMessage' in error &&
        'retryable' in error);
}
function isYouTubeAPIError(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        typeof error.status === 'number');
}
function handleYouTubeError(error) {
    switch (error.status) {
        case 401:
            return createAppError(types_1.ErrorCodes.AUTH_EXPIRED, 'YouTube authentication expired', 'Your YouTube session has expired. Please reconnect your account.', false);
        case 403:
            if (error.message.includes('quota')) {
                return createAppError(types_1.ErrorCodes.YOUTUBE_QUOTA, 'YouTube API quota exceeded', 'YouTube API quota has been exceeded. Please try again tomorrow.', false);
            }
            return createAppError(types_1.ErrorCodes.AUTH_REVOKED, 'YouTube access revoked', 'Access to your YouTube account has been revoked. Please reconnect your account.', false);
        case 429:
            return createAppError(types_1.ErrorCodes.YOUTUBE_RATE_LIMIT, 'YouTube API rate limit exceeded', 'Too many requests. Please wait a moment and try again.', true, 60);
        case 404:
            return createAppError(types_1.ErrorCodes.RESOURCE_NOT_FOUND, 'YouTube resource not found', 'The requested playlist or video was not found.', false);
        case 500:
        case 502:
        case 503:
            return createAppError(types_1.ErrorCodes.YOUTUBE_SERVER_ERROR, 'YouTube server error', 'YouTube is experiencing issues. Please try again later.', true);
        default:
            return createAppError(types_1.ErrorCodes.YOUTUBE_API_ERROR, error.message || 'YouTube API error', 'An error occurred while communicating with YouTube. Please try again.', true);
    }
}
function getUserErrorMessage(error) {
    const appError = normalizeError(error);
    return appError.userMessage;
}
function isRetryableError(error) {
    const appError = normalizeError(error);
    return appError.retryable;
}
function getRetryDelay(error) {
    const appError = normalizeError(error);
    return appError.retryAfter;
}
function getStatusCodeForError(error) {
    switch (error.code) {
        case 'AUTH_EXPIRED':
        case 'AUTH_REVOKED':
        case 'YOUTUBE_UNAUTHORIZED':
        case 'UNAUTHORIZED':
            return 401;
        case 'YOUTUBE_QUOTA':
        case 'YOUTUBE_RATE_LIMIT':
            return 429;
        case 'NETWORK_ERROR':
            return 503;
        case 'NOT_FOUND':
        case 'RESOURCE_NOT_FOUND':
            return 404;
        case 'INVALID_REQUEST':
        case 'INVALID_API_KEY':
        case 'INVALID_SNAPSHOT':
        case 'TOKEN_LIMIT_EXCEEDED':
            return 400;
        case 'EXECUTION_INTERRUPTED':
            return 409;
        default:
            return 500;
    }
}
//# sourceMappingURL=error-utils.js.map