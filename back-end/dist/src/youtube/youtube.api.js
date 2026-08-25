"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_RATE_LIMIT_CONFIG = exports.defaultMetadataLogger = exports.DEFAULT_RETRY_CONFIG = exports.YOUTUBE_API_BASE_URL = void 0;
exports.calculateRetryDelay = calculateRetryDelay;
exports.isRetryableError = isRetryableError;
exports.isTokenExpiredError = isTokenExpiredError;
exports.extractRetryAfter = extractRetryAfter;
exports.createYouTubeApiError = createYouTubeApiError;
exports.sleep = sleep;
exports.youtubeApiRequest = youtubeApiRequest;
exports.isAppError = isAppError;
exports.normalizeVideoMetadata = normalizeVideoMetadata;
exports.normalizeStringField = normalizeStringField;
exports.normalizeStringArrayField = normalizeStringArrayField;
exports.extractVideoMetadata = extractVideoMetadata;
exports.extractVideoMetadataBatch = extractVideoMetadataBatch;
exports.extractVideoMetadataSimple = extractVideoMetadataSimple;
exports.isValidVideoMetadata = isValidVideoMetadata;
exports.serializeVideoMetadata = serializeVideoMetadata;
exports.deserializeVideoMetadata = deserializeVideoMetadata;
exports.getVideoCaptionTracks = getVideoCaptionTracks;
exports.hasCaptionsAvailable = hasCaptionsAvailable;
exports.selectBestCaptionTrack = selectBestCaptionTrack;
exports.extractChaptersWithValidation = extractChaptersWithValidation;
exports.extractChapterTitles = extractChapterTitles;
exports.mergeChapterSources = mergeChapterSources;
exports.getVideoCaptionAndChapterInfo = getVideoCaptionAndChapterInfo;
exports.getBestThumbnailUrl = getBestThumbnailUrl;
exports.isWatchLaterPlaylist = isWatchLaterPlaylist;
exports.normalizePlaylist = normalizePlaylist;
exports.getPlaylists = getPlaylists;
exports.parseIsoDuration = parseIsoDuration;
exports.extractChaptersFromDescription = extractChaptersFromDescription;
exports.normalizeVideo = normalizeVideo;
exports.getPlaylistVideos = getPlaylistVideos;
exports.createPlaylist = createPlaylist;
exports.addVideoToPlaylist = addVideoToPlaylist;
exports.removeVideoFromPlaylist = removeVideoFromPlaylist;
exports.addVideosToPlaylist = addVideosToPlaylist;
exports.removeVideosFromPlaylist = removeVideosFromPlaylist;
const types_1 = require("../types");
const youtube_mock_1 = require("../dev-mock/youtube.mock");
exports.YOUTUBE_API_BASE_URL = 'https://www.googleapis.com/youtube/v3';
exports.DEFAULT_RETRY_CONFIG = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
};
function calculateRetryDelay(attempt, config = exports.DEFAULT_RETRY_CONFIG) {
    const exponentialDelay = config.baseDelayMs * Math.pow(config.backoffMultiplier, attempt);
    const cappedDelay = Math.min(exponentialDelay, config.maxDelayMs);
    const jitter = Math.random() * 1000;
    return cappedDelay + jitter;
}
function isRetryableError(status, errorResponse) {
    if (status === 0)
        return true;
    if (status >= 500 && status < 600)
        return true;
    if (status === 429)
        return true;
    if (status === 403) {
        const reason = errorResponse?.error?.errors?.[0]?.reason;
        return (reason === 'rateLimitExceeded' ||
            reason === 'userRateLimitExceeded' ||
            reason === 'quotaExceeded');
    }
    return false;
}
function isTokenExpiredError(errorResponse) {
    const reason = errorResponse?.error?.errors?.[0]?.reason;
    return reason === 'authError' || reason === 'unauthorized';
}
function extractRetryAfter(headers) {
    const retryAfter = headers.get('Retry-After');
    if (!retryAfter)
        return null;
    const seconds = parseInt(retryAfter, 10);
    if (!isNaN(seconds)) {
        return seconds * 1000;
    }
    const date = new Date(retryAfter);
    if (!isNaN(date.getTime())) {
        return Math.max(0, date.getTime() - Date.now());
    }
    return null;
}
function createYouTubeApiError(status, errorResponse, retryAfter) {
    const reason = errorResponse?.error?.errors?.[0]?.reason;
    const message = errorResponse?.error?.message || 'Unknown YouTube API error';
    if (status === 401) {
        return {
            code: types_1.ErrorCodes.AUTH_EXPIRED,
            message,
            userMessage: 'Your session has expired. Please sign in again.',
            retryable: false,
        };
    }
    if (status === 403) {
        if (reason === 'quotaExceeded') {
            return {
                code: types_1.ErrorCodes.YOUTUBE_QUOTA,
                message,
                userMessage: 'YouTube API quota exceeded. Please try again tomorrow.',
                retryable: false,
            };
        }
        if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
            const waitTime = retryAfter || 60;
            return {
                code: types_1.ErrorCodes.YOUTUBE_RATE_LIMIT,
                message,
                userMessage: `Rate limit exceeded. Please wait ${waitTime} seconds before trying again.`,
                retryable: true,
                retryAfter: waitTime,
            };
        }
    }
    if (status === 429) {
        const waitTime = retryAfter || 60;
        return {
            code: types_1.ErrorCodes.YOUTUBE_RATE_LIMIT,
            message,
            userMessage: `Too many requests. Automatically retrying in ${waitTime} seconds...`,
            retryable: true,
            retryAfter: waitTime,
        };
    }
    if (status >= 500 || status === 0) {
        return {
            code: types_1.ErrorCodes.NETWORK_ERROR,
            message,
            userMessage: 'A network error occurred. Please check your connection and try again.',
            retryable: true,
        };
    }
    return {
        code: types_1.ErrorCodes.NETWORK_ERROR,
        message,
        userMessage: message,
        retryable: false,
    };
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function youtubeApiRequest(endpoint, accessToken, options = {}) {
    if (process.env.NEXT_PUBLIC_USE_MOCK_DATA === 'true') {
        return (0, youtube_mock_1.mockYoutubeApiRequest)(endpoint, options);
    }
    const { method = 'GET', body, params, retryConfig: customRetryConfig, onTokenRefresh, } = options;
    const retryConfig = {
        ...exports.DEFAULT_RETRY_CONFIG,
        ...customRetryConfig,
    };
    const url = new URL(`${exports.YOUTUBE_API_BASE_URL}${endpoint}`);
    if (params) {
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined) {
                url.searchParams.set(key, String(value));
            }
        });
    }
    let currentToken = accessToken;
    let tokenRefreshed = false;
    for (let attempt = 0; attempt <= retryConfig.maxRetries; attempt++) {
        try {
            const response = await fetch(url.toString(), {
                method,
                headers: {
                    Authorization: `Bearer ${currentToken}`,
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: body ? JSON.stringify(body) : undefined,
            });
            if (response.ok) {
                const data = (await response.json());
                return {
                    data,
                    status: response.status,
                    headers: response.headers,
                };
            }
            let errorResponse;
            try {
                errorResponse = (await response.json());
            }
            catch {
            }
            if (response.status === 401 && !tokenRefreshed && onTokenRefresh) {
                const newToken = await onTokenRefresh();
                if (newToken) {
                    currentToken = newToken;
                    tokenRefreshed = true;
                    attempt--;
                    continue;
                }
                throw createYouTubeApiError(401, errorResponse);
            }
            const retryAfterMs = extractRetryAfter(response.headers);
            const retryAfterSeconds = retryAfterMs
                ? Math.ceil(retryAfterMs / 1000)
                : undefined;
            if (isRetryableError(response.status, errorResponse) &&
                attempt < retryConfig.maxRetries) {
                const delay = retryAfterMs ?? calculateRetryDelay(attempt, retryConfig);
                await sleep(delay);
                continue;
            }
            throw createYouTubeApiError(response.status, errorResponse, retryAfterSeconds);
        }
        catch (error) {
            if (error instanceof TypeError && error.message.includes('fetch')) {
                if (attempt < retryConfig.maxRetries) {
                    const delay = calculateRetryDelay(attempt, retryConfig);
                    await sleep(delay);
                    continue;
                }
                throw createYouTubeApiError(0);
            }
            if (isAppError(error)) {
                throw error;
            }
            throw {
                code: types_1.ErrorCodes.NETWORK_ERROR,
                message: error instanceof Error ? error.message : 'Unknown error',
                userMessage: 'An unexpected error occurred. Please try again.',
                retryable: false,
            };
        }
    }
    throw createYouTubeApiError(0);
}
function isAppError(error) {
    return (typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        'message' in error &&
        'userMessage' in error &&
        'retryable' in error);
}
function normalizeVideoMetadata(raw, channelCategory, captions, chapterTitles) {
    const videoId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const title = typeof raw.snippet?.title === 'string' ? raw.snippet.title.trim() : '';
    const description = typeof raw.snippet?.description === 'string' ? raw.snippet.description : '';
    const channelName = typeof raw.snippet?.channelTitle === 'string'
        ? raw.snippet.channelTitle.trim()
        : '';
    let tags = [];
    if (Array.isArray(raw.snippet?.tags)) {
        tags = raw.snippet.tags
            .filter((tag) => typeof tag === 'string')
            .map((tag) => tag.trim())
            .filter((tag) => tag.length > 0);
    }
    const normalizedChannelCategory = typeof channelCategory === 'string' ? channelCategory.trim() : '';
    const metadata = {
        videoId,
        title,
        description,
        tags,
        channelName,
        channelCategory: normalizedChannelCategory,
    };
    if (typeof captions === 'string' && captions.trim().length > 0) {
        metadata.captions = captions;
    }
    if (Array.isArray(chapterTitles) && chapterTitles.length > 0) {
        const normalizedChapters = chapterTitles
            .filter((title) => typeof title === 'string')
            .map((title) => title.trim())
            .filter((title) => title.length > 0);
        if (normalizedChapters.length > 0) {
            metadata.chapterTitles = normalizedChapters;
        }
    }
    return metadata;
}
exports.defaultMetadataLogger = {
    warn: (message, context) => {
        console.warn(`[MetadataExtraction] ${message}`, context ?? '');
    },
    info: (message, context) => {
        if (process.env.NODE_ENV !== 'test') {
            console.info(`[MetadataExtraction] ${message}`, context ?? '');
        }
    },
};
function normalizeStringField(value, trim = true) {
    if (typeof value !== 'string') {
        return '';
    }
    return trim ? value.trim() : value;
}
function normalizeStringArrayField(value) {
    if (!Array.isArray(value)) {
        return [];
    }
    return value
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}
function extractVideoMetadata(video, options = {}) {
    const { logger = exports.defaultMetadataLogger, logMissingFields = true } = options;
    const missingFields = [];
    const restrictedFields = [];
    const videoId = normalizeStringField(video.id);
    if (!videoId) {
        missingFields.push('videoId');
        if (logMissingFields) {
            logger.warn('Missing required field: videoId', { video });
        }
    }
    const title = normalizeStringField(video.title);
    if (!title) {
        missingFields.push('title');
        if (logMissingFields) {
            logger.warn('Missing required field: title', { videoId });
        }
    }
    const description = normalizeStringField(video.description, false);
    const tags = normalizeStringArrayField(video.tags);
    if (tags.length === 0 && video.tags && video.tags.length > 0) {
        restrictedFields.push('tags');
        if (logMissingFields) {
            logger.warn('Tags field contained only invalid values', { videoId });
        }
    }
    const channelName = normalizeStringField(video.channelName);
    if (!channelName) {
        missingFields.push('channelName');
        if (logMissingFields) {
            logger.warn('Missing field: channelName', { videoId });
        }
    }
    const channelCategory = normalizeStringField(video.channelCategory);
    if (!channelCategory) {
        if (logMissingFields) {
            logger.info('Channel category not available', { videoId });
        }
    }
    const metadata = {
        videoId,
        title,
        description,
        tags,
        channelName,
        channelCategory,
    };
    if (video.captions !== undefined) {
        const captions = normalizeStringField(video.captions, false);
        if (captions.trim().length > 0) {
            metadata.captions = captions;
        }
    }
    if (video.chapters &&
        Array.isArray(video.chapters) &&
        video.chapters.length > 0) {
        const chapterTitles = video.chapters
            .map((chapter) => normalizeStringField(chapter?.title))
            .filter((title) => title.length > 0);
        if (chapterTitles.length > 0) {
            metadata.chapterTitles = chapterTitles;
        }
    }
    return {
        metadata,
        missingFields,
        restrictedFields,
    };
}
function extractVideoMetadataBatch(videos, options = {}) {
    return videos.map((video) => extractVideoMetadata(video, options));
}
function extractVideoMetadataSimple(videos, options = {}) {
    return videos.map((video) => extractVideoMetadata(video, options).metadata);
}
function isValidVideoMetadata(metadata) {
    if (!metadata.videoId || typeof metadata.videoId !== 'string')
        return false;
    if (!metadata.title || typeof metadata.title !== 'string')
        return false;
    if (typeof metadata.description !== 'string')
        return false;
    if (!Array.isArray(metadata.tags))
        return false;
    if (typeof metadata.channelName !== 'string')
        return false;
    if (typeof metadata.channelCategory !== 'string')
        return false;
    if (metadata.captions !== undefined && typeof metadata.captions !== 'string')
        return false;
    if (metadata.chapterTitles !== undefined &&
        !Array.isArray(metadata.chapterTitles))
        return false;
    return true;
}
function serializeVideoMetadata(metadata) {
    return JSON.stringify(metadata);
}
function deserializeVideoMetadata(json) {
    const parsed = JSON.parse(json);
    if (typeof parsed.videoId !== 'string') {
        throw new Error('Invalid VideoMetadata: videoId must be a string');
    }
    if (typeof parsed.title !== 'string') {
        throw new Error('Invalid VideoMetadata: title must be a string');
    }
    if (typeof parsed.description !== 'string') {
        throw new Error('Invalid VideoMetadata: description must be a string');
    }
    if (!Array.isArray(parsed.tags)) {
        throw new Error('Invalid VideoMetadata: tags must be an array');
    }
    if (typeof parsed.channelName !== 'string') {
        throw new Error('Invalid VideoMetadata: channelName must be a string');
    }
    if (typeof parsed.channelCategory !== 'string') {
        throw new Error('Invalid VideoMetadata: channelCategory must be a string');
    }
    if (parsed.captions !== undefined && typeof parsed.captions !== 'string') {
        throw new Error('Invalid VideoMetadata: captions must be a string if present');
    }
    if (parsed.chapterTitles !== undefined &&
        !Array.isArray(parsed.chapterTitles)) {
        throw new Error('Invalid VideoMetadata: chapterTitles must be an array if present');
    }
    return parsed;
}
async function getVideoCaptionTracks(accessToken, videoId, options = {}) {
    const { onTokenRefresh } = options;
    try {
        const response = await youtubeApiRequest('/captions', accessToken, {
            params: {
                part: 'snippet',
                videoId,
            },
            onTokenRefresh,
        });
        if (!response.data.items || !Array.isArray(response.data.items)) {
            return [];
        }
        return response.data.items.map((item) => ({
            id: item.id || '',
            language: item.snippet?.language || '',
            name: item.snippet?.name || '',
            isAutoGenerated: item.snippet?.trackKind === 'ASR',
            isCC: item.snippet?.isCC || false,
        }));
    }
    catch (error) {
        if (process.env.NODE_ENV !== 'test') {
            console.warn(`Failed to fetch captions for video ${videoId}:`, error);
        }
        return [];
    }
}
function hasCaptionsAvailable(captionField) {
    return captionField === 'true';
}
function selectBestCaptionTrack(tracks, preferredLanguage = 'en') {
    if (tracks.length === 0)
        return undefined;
    const manualTracks = tracks.filter((t) => !t.isAutoGenerated);
    const autoTracks = tracks.filter((t) => t.isAutoGenerated);
    const manualPreferred = manualTracks.find((t) => t.language === preferredLanguage);
    if (manualPreferred)
        return manualPreferred;
    const manualAny = manualTracks[0];
    if (manualAny)
        return manualAny;
    const autoPreferred = autoTracks.find((t) => t.language === preferredLanguage);
    if (autoPreferred)
        return autoPreferred;
    return autoTracks[0];
}
function extractChaptersWithValidation(description, options = {}) {
    const { minChapters = 3, requireStartAtZero = true } = options;
    const chapters = extractChaptersFromDescription(description);
    if (chapters.length < minChapters) {
        return [];
    }
    if (requireStartAtZero && chapters[0]?.startTime !== 0) {
        return [];
    }
    for (let i = 1; i < chapters.length; i++) {
        if (chapters[i].startTime <= chapters[i - 1].startTime) {
            return [];
        }
    }
    return chapters;
}
function extractChapterTitles(chapters) {
    if (!chapters || !Array.isArray(chapters)) {
        return [];
    }
    return chapters
        .map((chapter) => chapter.title?.trim())
        .filter((title) => typeof title === 'string' && title.length > 0);
}
function mergeChapterSources(descriptionChapters, apiChapters) {
    if (!apiChapters || apiChapters.length === 0) {
        return descriptionChapters;
    }
    if (descriptionChapters.length === 0) {
        return apiChapters;
    }
    if (apiChapters.length >= descriptionChapters.length) {
        return apiChapters;
    }
    return descriptionChapters;
}
async function getVideoCaptionAndChapterInfo(accessToken, videoId, description, captionField, options = {}) {
    const { preferredLanguage = 'en' } = options;
    const hasCaptions = hasCaptionsAvailable(captionField);
    let captionTracks = [];
    let selectedCaptionTrack;
    if (hasCaptions) {
        captionTracks = await getVideoCaptionTracks(accessToken, videoId, options);
        selectedCaptionTrack = selectBestCaptionTrack(captionTracks, preferredLanguage);
    }
    const chapters = extractChaptersWithValidation(description);
    const chapterTitles = extractChapterTitles(chapters);
    return {
        videoId,
        captionTracks,
        hasCaptions,
        selectedCaptionTrack,
        chapters,
        chapterTitles,
    };
}
function getBestThumbnailUrl(thumbnails) {
    if (!thumbnails)
        return '';
    const url = thumbnails.maxres?.url ||
        thumbnails.standard?.url ||
        thumbnails.high?.url ||
        thumbnails.medium?.url ||
        thumbnails.default?.url;
    return url || '';
}
function isWatchLaterPlaylist(playlistId) {
    return playlistId === 'WL';
}
function normalizePlaylist(item) {
    const id = item.id || '';
    const title = item.snippet?.title?.trim() || '';
    const description = item.snippet?.description || '';
    const thumbnailUrl = getBestThumbnailUrl(item.snippet?.thumbnails);
    const videoCount = item.contentDetails?.itemCount ?? 0;
    const updatedAt = item.snippet?.publishedAt || new Date().toISOString();
    return {
        id,
        title,
        description,
        thumbnailUrl,
        videoCount,
        updatedAt,
        isWatchLater: isWatchLaterPlaylist(id),
    };
}
async function getPlaylists(accessToken, options = {}) {
    const { onTokenRefresh, onProgress, maxResults } = options;
    const playlists = [];
    let pageToken;
    let totalResults = 0;
    let hasMorePages = true;
    const pageSize = 50;
    while (hasMorePages) {
        const response = await youtubeApiRequest('/playlists', accessToken, {
            params: {
                part: 'snippet,contentDetails,status',
                mine: true,
                maxResults: pageSize,
                pageToken,
            },
            onTokenRefresh,
        });
        const data = response.data;
        if (totalResults === 0) {
            totalResults = data.pageInfo?.totalResults || 0;
        }
        if (data.items && Array.isArray(data.items)) {
            for (const item of data.items) {
                const playlist = normalizePlaylist(item);
                playlists.push(playlist);
                if (maxResults && playlists.length >= maxResults) {
                    hasMorePages = false;
                    break;
                }
            }
        }
        if (onProgress) {
            onProgress(playlists.length, totalResults);
        }
        pageToken = data.nextPageToken;
        if (!pageToken || (maxResults && playlists.length >= maxResults)) {
            hasMorePages = false;
        }
    }
    const hasWatchLater = playlists.some((p) => p.isWatchLater);
    if (!hasWatchLater) {
        try {
            const watchLaterResponse = await youtubeApiRequest('/playlists', accessToken, {
                params: {
                    part: 'snippet,contentDetails,status',
                    id: 'WL',
                },
                onTokenRefresh,
            });
            if (watchLaterResponse.data.items &&
                watchLaterResponse.data.items.length > 0) {
                const watchLaterPlaylist = normalizePlaylist(watchLaterResponse.data.items[0]);
                playlists.unshift(watchLaterPlaylist);
            }
        }
        catch {
        }
    }
    return playlists;
}
function parseIsoDuration(isoDuration) {
    if (!isoDuration)
        return '0:00';
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match)
        return '0:00';
    const hours = parseInt(match[1] || '0', 10);
    const minutes = parseInt(match[2] || '0', 10);
    const seconds = parseInt(match[3] || '0', 10);
    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
function extractChaptersFromDescription(description) {
    if (!description)
        return [];
    const chapters = [];
    const lines = description.split('\n');
    const timestampRegex = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+)$/;
    for (const line of lines) {
        const trimmedLine = line.trim();
        const match = trimmedLine.match(timestampRegex);
        if (match) {
            const hours = match[1] ? parseInt(match[1], 10) : 0;
            const minutes = parseInt(match[2], 10);
            const seconds = parseInt(match[3], 10);
            const title = match[4].trim();
            if (title.length > 0) {
                const startTime = hours * 3600 + minutes * 60 + seconds;
                chapters.push({ title, startTime });
            }
        }
    }
    return chapters;
}
function normalizeVideo(playlistItem, videoDetails) {
    const playlistItemId = playlistItem.id || '';
    const videoId = playlistItem.contentDetails?.videoId ||
        playlistItem.snippet?.resourceId?.videoId ||
        '';
    const videoSnippet = videoDetails?.snippet;
    const playlistSnippet = playlistItem.snippet;
    const contentDetails = videoDetails?.contentDetails;
    const title = (videoSnippet?.title || playlistSnippet?.title || '').trim();
    const description = videoSnippet?.description || playlistSnippet?.description || '';
    const channelName = (videoSnippet?.channelTitle ||
        playlistSnippet?.channelTitle ||
        playlistSnippet?.videoOwnerChannelTitle ||
        '').trim();
    const thumbnailUrl = getBestThumbnailUrl(videoSnippet?.thumbnails || playlistSnippet?.thumbnails);
    const duration = parseIsoDuration(contentDetails?.duration);
    const publishedAt = videoSnippet?.publishedAt ||
        playlistItem.contentDetails?.videoPublishedAt ||
        new Date().toISOString();
    let tags = [];
    if (videoSnippet && Array.isArray(videoSnippet.tags)) {
        tags = videoSnippet.tags
            .filter((tag) => typeof tag === 'string')
            .map((tag) => tag.trim())
            .filter((tag) => tag.length > 0);
    }
    const categoryId = videoSnippet?.categoryId || '';
    const chapters = extractChaptersFromDescription(description);
    const channelCategory = '';
    return {
        id: videoId,
        playlistItemId,
        title,
        description,
        tags,
        categoryId,
        thumbnailUrl,
        duration,
        channelName,
        channelCategory,
        chapters: chapters.length > 0 ? chapters : undefined,
        publishedAt,
    };
}
async function fetchVideoDetails(accessToken, videoIds, options = {}) {
    const videoMap = new Map();
    if (videoIds.length === 0)
        return videoMap;
    const batchSize = 50;
    for (let i = 0; i < videoIds.length; i += batchSize) {
        const batch = videoIds.slice(i, i + batchSize);
        try {
            const response = await youtubeApiRequest('/videos', accessToken, {
                params: {
                    part: 'snippet,contentDetails,status',
                    id: batch.join(','),
                },
                onTokenRefresh: options.onTokenRefresh,
            });
            if (response.data.items && Array.isArray(response.data.items)) {
                for (const item of response.data.items) {
                    if (item.id) {
                        videoMap.set(item.id, item);
                    }
                }
            }
        }
        catch (error) {
            console.warn(`Failed to fetch video details for batch starting at ${i}:`, error);
        }
    }
    return videoMap;
}
async function getPlaylistVideos(accessToken, playlistId, options = {}) {
    const { onTokenRefresh, onProgress, maxResults } = options;
    const playlistItems = [];
    let pageToken;
    let totalResults = 0;
    let hasMorePages = true;
    const pageSize = 50;
    while (hasMorePages) {
        const response = await youtubeApiRequest('/playlistItems', accessToken, {
            params: {
                part: 'snippet,contentDetails,status',
                playlistId,
                maxResults: pageSize,
                pageToken,
            },
            onTokenRefresh,
        });
        const data = response.data;
        if (totalResults === 0) {
            totalResults = data.pageInfo?.totalResults || 0;
        }
        if (data.items && Array.isArray(data.items)) {
            for (const item of data.items) {
                const privacyStatus = item.status?.privacyStatus;
                if (privacyStatus === 'private' ||
                    privacyStatus === 'privacyStatusUnspecified') {
                    continue;
                }
                playlistItems.push(item);
                if (maxResults && playlistItems.length >= maxResults) {
                    hasMorePages = false;
                    break;
                }
            }
        }
        if (onProgress) {
            const phase1Progress = Math.min(playlistItems.length, totalResults);
            onProgress(phase1Progress, totalResults * 2);
        }
        pageToken = data.nextPageToken;
        if (!pageToken || (maxResults && playlistItems.length >= maxResults)) {
            hasMorePages = false;
        }
    }
    const videoIds = playlistItems
        .map((item) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
        .filter((id) => typeof id === 'string' && id.length > 0);
    const videoDetailsMap = await fetchVideoDetails(accessToken, videoIds, {
        onTokenRefresh,
    });
    const videos = [];
    for (let i = 0; i < playlistItems.length; i++) {
        const playlistItem = playlistItems[i];
        const videoId = playlistItem.contentDetails?.videoId ||
            playlistItem.snippet?.resourceId?.videoId;
        const videoDetails = videoId ? videoDetailsMap.get(videoId) : undefined;
        const video = normalizeVideo(playlistItem, videoDetails);
        if (video.id) {
            videos.push(video);
        }
        if (onProgress) {
            const phase2Progress = totalResults + i + 1;
            onProgress(phase2Progress, totalResults * 2);
        }
    }
    if (onProgress) {
        onProgress(videos.length, videos.length);
    }
    return videos;
}
exports.DEFAULT_RATE_LIMIT_CONFIG = {
    minDelayMs: 100,
    maxDelayMs: 5000,
    backoffMultiplier: 2,
};
let currentRateLimitDelay = exports.DEFAULT_RATE_LIMIT_CONFIG.minDelayMs;
let lastOperationTime = 0;
async function applyRateLimitDelay(config = exports.DEFAULT_RATE_LIMIT_CONFIG) {
    const now = Date.now();
    const timeSinceLastOp = now - lastOperationTime;
    if (timeSinceLastOp > config.maxDelayMs) {
        currentRateLimitDelay = config.minDelayMs;
    }
    if (currentRateLimitDelay > 0) {
        await sleep(currentRateLimitDelay);
    }
    lastOperationTime = Date.now();
}
function increaseRateLimitDelay(config = exports.DEFAULT_RATE_LIMIT_CONFIG) {
    currentRateLimitDelay = Math.min(currentRateLimitDelay * config.backoffMultiplier, config.maxDelayMs);
}
function resetRateLimitDelay(config = exports.DEFAULT_RATE_LIMIT_CONFIG) {
    currentRateLimitDelay = config.minDelayMs;
}
async function createPlaylist(accessToken, title, options = {}) {
    const { onTokenRefresh, description = '', privacyStatus = 'private', } = options;
    if (!title || title.trim().length === 0) {
        throw {
            code: types_1.ErrorCodes.NETWORK_ERROR,
            message: 'Playlist title is required',
            userMessage: 'Please provide a title for the playlist.',
            retryable: false,
        };
    }
    await applyRateLimitDelay();
    try {
        const response = await youtubeApiRequest('/playlists', accessToken, {
            method: 'POST',
            params: {
                part: 'snippet,status',
            },
            body: {
                snippet: {
                    title: title.trim(),
                    description: description.trim(),
                },
                status: {
                    privacyStatus,
                },
            },
            onTokenRefresh,
        });
        resetRateLimitDelay();
        const data = response.data;
        return {
            id: data.id || '',
            title: data.snippet?.title?.trim() || title.trim(),
            description: data.snippet?.description || description,
            thumbnailUrl: getBestThumbnailUrl(data.snippet?.thumbnails),
            videoCount: 0,
            updatedAt: data.snippet?.publishedAt || new Date().toISOString(),
            isWatchLater: false,
        };
    }
    catch (error) {
        if (isAppError(error) && error.code === types_1.ErrorCodes.YOUTUBE_RATE_LIMIT) {
            increaseRateLimitDelay();
        }
        throw error;
    }
}
async function addVideoToPlaylist(accessToken, playlistId, videoId, options = {}) {
    const { onTokenRefresh, position } = options;
    if (!playlistId || playlistId.trim().length === 0) {
        throw {
            code: types_1.ErrorCodes.NETWORK_ERROR,
            message: 'Playlist ID is required',
            userMessage: 'Please provide a valid playlist ID.',
            retryable: false,
        };
    }
    if (!videoId || videoId.trim().length === 0) {
        throw {
            code: types_1.ErrorCodes.NETWORK_ERROR,
            message: 'Video ID is required',
            userMessage: 'Please provide a valid video ID.',
            retryable: false,
        };
    }
    await applyRateLimitDelay();
    try {
        const body = {
            snippet: {
                playlistId: playlistId.trim(),
                resourceId: {
                    kind: 'youtube#video',
                    videoId: videoId.trim(),
                },
            },
        };
        if (position !== undefined && position >= 0) {
            body.snippet.position = position;
        }
        const response = await youtubeApiRequest('/playlistItems', accessToken, {
            method: 'POST',
            params: {
                part: 'snippet',
            },
            body,
            onTokenRefresh,
        });
        resetRateLimitDelay();
        return response.data.id || '';
    }
    catch (error) {
        if (isAppError(error) && error.code === types_1.ErrorCodes.YOUTUBE_RATE_LIMIT) {
            increaseRateLimitDelay();
        }
        throw error;
    }
}
async function removeVideoFromPlaylist(accessToken, playlistItemId, options = {}) {
    const { onTokenRefresh } = options;
    if (!playlistItemId || playlistItemId.trim().length === 0) {
        throw {
            code: types_1.ErrorCodes.NETWORK_ERROR,
            message: 'Playlist item ID is required',
            userMessage: 'Please provide a valid playlist item ID.',
            retryable: false,
        };
    }
    await applyRateLimitDelay();
    try {
        await youtubeApiRequest('/playlistItems', accessToken, {
            method: 'DELETE',
            params: {
                id: playlistItemId.trim(),
            },
            onTokenRefresh,
        });
        resetRateLimitDelay();
    }
    catch (error) {
        if (isAppError(error) && error.code === types_1.ErrorCodes.YOUTUBE_RATE_LIMIT) {
            increaseRateLimitDelay();
        }
        throw error;
    }
}
async function addVideosToPlaylist(accessToken, playlistId, videoIds, options = {}) {
    const { onTokenRefresh, onProgress } = options;
    const results = [];
    for (let i = 0; i < videoIds.length; i++) {
        const videoId = videoIds[i];
        try {
            const playlistItemId = await addVideoToPlaylist(accessToken, playlistId, videoId, { onTokenRefresh });
            results.push({ videoId, playlistItemId });
        }
        catch (error) {
            results.push({
                videoId,
                error: isAppError(error)
                    ? error
                    : {
                        code: types_1.ErrorCodes.NETWORK_ERROR,
                        message: error instanceof Error ? error.message : 'Unknown error',
                        userMessage: 'Failed to add video to playlist.',
                        retryable: true,
                    },
            });
        }
        if (onProgress) {
            onProgress(i + 1, videoIds.length);
        }
    }
    return results;
}
async function removeVideosFromPlaylist(accessToken, playlistItemIds, options = {}) {
    const { onTokenRefresh, onProgress } = options;
    const results = [];
    for (let i = 0; i < playlistItemIds.length; i++) {
        const playlistItemId = playlistItemIds[i];
        try {
            await removeVideoFromPlaylist(accessToken, playlistItemId, {
                onTokenRefresh,
            });
            results.push({ playlistItemId, success: true });
        }
        catch (error) {
            results.push({
                playlistItemId,
                success: false,
                error: isAppError(error)
                    ? error
                    : {
                        code: types_1.ErrorCodes.NETWORK_ERROR,
                        message: error instanceof Error ? error.message : 'Unknown error',
                        userMessage: 'Failed to remove video from playlist.',
                        retryable: true,
                    },
            });
        }
        if (onProgress) {
            onProgress(i + 1, playlistItemIds.length);
        }
    }
    return results;
}
//# sourceMappingURL=youtube.api.js.map