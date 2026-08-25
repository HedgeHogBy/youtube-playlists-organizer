"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFailedVideo = createFailedVideo;
exports.isRetryableFailure = isRetryableFailure;
exports.createVideoForManualReview = createVideoForManualReview;
exports.convertToManualReview = convertToManualReview;
exports.mergeCategorizationResults = mergeCategorizationResults;
exports.analyzeVideosWithFailureHandling = analyzeVideosWithFailureHandling;
exports.determineFailureReason = determineFailureReason;
exports.getUncategorizedVideos = getUncategorizedVideos;
exports.getRetryableFailedVideos = getRetryableFailedVideos;
function createFailedVideo(videoId, title, reason, errorMessage) {
    const reasonMessages = {
        llm_error: 'LLM API returned an error',
        parse_error: 'Failed to parse LLM response',
        timeout: 'Analysis request timed out',
        rate_limit: 'Rate limited by LLM provider',
        invalid_response: 'LLM returned invalid or empty response',
        not_categorized: 'Video was not assigned to any category',
        unknown: 'Unknown error occurred during analysis',
    };
    const baseMessage = reasonMessages[reason];
    const fullMessage = errorMessage
        ? `${baseMessage}: ${errorMessage}`
        : baseMessage;
    return {
        videoId,
        title,
        reason: fullMessage,
        retryable: isRetryableFailure(reason),
        failedAt: new Date().toISOString(),
    };
}
function isRetryableFailure(reason) {
    const retryableReasons = [
        'llm_error',
        'timeout',
        'rate_limit',
        'invalid_response',
    ];
    return retryableReasons.includes(reason);
}
function createVideoForManualReview(video, failure) {
    return {
        video,
        failure,
        status: 'pending',
    };
}
function convertToManualReview(failedVideos, videoMap) {
    return failedVideos.map((failure) => {
        const video = videoMap.get(failure.videoId);
        if (!video) {
            const minimalVideo = {
                videoId: failure.videoId,
                title: failure.title,
                description: '',
                tags: [],
                channelName: '',
                channelCategory: '',
            };
            return createVideoForManualReview(minimalVideo, failure);
        }
        return createVideoForManualReview(video, failure);
    });
}
function mergeCategorizationResults(results) {
    const allCategories = results.flatMap((r) => r.categories);
    const allFailedVideoIds = results.flatMap((r) => r.failedVideoIds);
    const allFailedVideos = results.flatMap((r) => r.failedVideos);
    const uniqueFailedVideoIds = Array.from(new Set(allFailedVideoIds));
    const seenVideoIds = new Set();
    const uniqueFailedVideos = allFailedVideos.filter((fv) => {
        if (seenVideoIds.has(fv.videoId)) {
            return false;
        }
        seenVideoIds.add(fv.videoId);
        return true;
    });
    return {
        categories: allCategories,
        failedVideoIds: uniqueFailedVideoIds,
        failedVideos: uniqueFailedVideos,
    };
}
async function analyzeVideosWithFailureHandling(videos, provider, apiKey, config) {
    const mergedConfig = {
        maxRetries: 2,
        retryDelayMs: 1000,
        continueOnFailure: true,
        ...config,
    };
    if (videos.length === 0) {
        return {
            categories: [],
            failedVideoIds: [],
            failedVideos: [],
            videosForManualReview: [],
            totalProcessed: 0,
            successCount: 0,
            failureCount: 0,
            completed: true,
        };
    }
    const videoMap = new Map(videos.map((v) => [v.videoId, v]));
    let result;
    let lastError = null;
    let attempts = 0;
    while (attempts <= (mergedConfig.maxRetries ?? 2)) {
        try {
            result = await provider.categorizeVideos(videos, apiKey, mergedConfig);
            const videosForManualReview = convertToManualReview(result.failedVideos, videoMap);
            const successCount = videos.length - result.failedVideoIds.length;
            return {
                ...result,
                videosForManualReview,
                totalProcessed: videos.length,
                successCount,
                failureCount: result.failedVideoIds.length,
                completed: true,
            };
        }
        catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));
            attempts++;
            if (attempts <= (mergedConfig.maxRetries ?? 2)) {
                await delay(mergedConfig.retryDelayMs ?? 1000);
            }
        }
    }
    if (mergedConfig.continueOnFailure) {
        const failureReason = determineFailureReason(lastError);
        const failedVideos = videos.map((v) => createFailedVideo(v.videoId, v.title, failureReason, lastError?.message));
        const videosForManualReview = convertToManualReview(failedVideos, videoMap);
        return {
            categories: [],
            failedVideoIds: videos.map((v) => v.videoId),
            failedVideos,
            videosForManualReview,
            totalProcessed: videos.length,
            successCount: 0,
            failureCount: videos.length,
            completed: true,
        };
    }
    throw lastError ?? new Error('Analysis failed after all retries');
}
function determineFailureReason(error) {
    if (!error) {
        return 'unknown';
    }
    const message = error.message.toLowerCase();
    if (message.includes('timeout') || message.includes('timed out')) {
        return 'timeout';
    }
    if (message.includes('rate limit') || message.includes('429')) {
        return 'rate_limit';
    }
    if (message.includes('parse') || message.includes('json')) {
        return 'parse_error';
    }
    if (message.includes('empty') || message.includes('invalid')) {
        return 'invalid_response';
    }
    if (message.includes('api') || message.includes('request failed')) {
        return 'llm_error';
    }
    return 'unknown';
}
function getUncategorizedVideos(allVideos, result) {
    const categorizedIds = new Set(result.categories.flatMap((c) => c.videoIds));
    return allVideos.filter((v) => !categorizedIds.has(v.videoId));
}
function getRetryableFailedVideos(result, videoMap) {
    return result.failedVideos
        .filter((fv) => fv.retryable)
        .map((fv) => videoMap.get(fv.videoId))
        .filter((v) => v !== undefined);
}
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
//# sourceMappingURL=analysis-failure-handler.js.map