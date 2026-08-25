"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEST_ENCRYPTION_SECRET = exports.encryptionPropertyConfig = exports.quickPropertyConfig = exports.extendedPropertyConfig = exports.defaultPropertyConfig = void 0;
exports.assertDefined = assertDefined;
exports.assertSameElements = assertSameElements;
exports.deepEqual = deepEqual;
exports.createVideoMetadata = createVideoMetadata;
exports.createPlaylist = createPlaylist;
exports.createCategorySuggestion = createCategorySuggestion;
exports.createPlaylistSnapshot = createPlaylistSnapshot;
exports.createAnalysisCache = createAnalysisCache;
exports.createExecutionState = createExecutionState;
exports.isValidIsoDate = isValidIsoDate;
exports.isValidVideoId = isValidVideoId;
exports.isValidOpenAiApiKey = isValidOpenAiApiKey;
exports.isValidContentHash = isValidContentHash;
exports.createTokenPair = createTokenPair;
exports.createExpiredTokenPair = createExpiredTokenPair;
exports.defaultPropertyConfig = {
    numRuns: 100,
    verbose: false,
    endOnFailure: true,
};
exports.extendedPropertyConfig = {
    numRuns: 500,
    verbose: false,
    endOnFailure: true,
};
exports.quickPropertyConfig = {
    numRuns: 20,
    verbose: true,
    endOnFailure: true,
};
exports.encryptionPropertyConfig = {
    numRuns: 25,
    verbose: false,
    endOnFailure: true,
};
function assertDefined(value, message) {
    if (value === null || value === undefined) {
        throw new Error(message ?? 'Expected value to be defined');
    }
}
function assertSameElements(actual, expected, compareFn) {
    if (actual.length !== expected.length)
        return false;
    const compare = compareFn ?? ((a, b) => a === b);
    const remaining = [...expected];
    for (const item of actual) {
        const index = remaining.findIndex((e) => compare(item, e));
        if (index === -1)
            return false;
        remaining.splice(index, 1);
    }
    return remaining.length === 0;
}
function deepEqual(a, b) {
    if (a === b)
        return true;
    if (a === null || b === null)
        return false;
    if (typeof a !== typeof b)
        return false;
    if (typeof a === 'object' && typeof b === 'object') {
        const aObj = a;
        const bObj = b;
        const aKeys = Object.keys(aObj);
        const bKeys = Object.keys(bObj);
        if (aKeys.length !== bKeys.length)
            return false;
        return aKeys.every((key) => deepEqual(aObj[key], bObj[key]));
    }
    return false;
}
function createVideoMetadata(overrides = {}) {
    return {
        videoId: 'dQw4w9WgXcQ',
        title: 'Test Video',
        description: 'A test video description',
        tags: ['test', 'video'],
        channelName: 'Test Channel',
        channelCategory: 'Entertainment',
        ...overrides,
    };
}
function createPlaylist(overrides = {}) {
    return {
        id: 'PLtest123456789',
        title: 'Test Playlist',
        description: 'A test playlist',
        thumbnailUrl: 'https://example.com/thumb.jpg',
        videoCount: 10,
        updatedAt: new Date().toISOString(),
        isWatchLater: false,
        ...overrides,
    };
}
function createCategorySuggestion(overrides = {}) {
    return {
        id: 'cat-123',
        name: 'Test Category',
        videoIds: ['dQw4w9WgXcQ'],
        confidence: 0.9,
        ...overrides,
    };
}
function createPlaylistSnapshot(overrides = {}) {
    return {
        playlistId: 'PLtest123456789',
        playlistTitle: 'Test Playlist',
        createdAt: new Date().toISOString(),
        videos: [],
        contentHash: 'a'.repeat(64),
        ...overrides,
    };
}
function createAnalysisCache(overrides = {}) {
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return {
        playlistId: 'PLtest123456789',
        contentHash: 'a'.repeat(64),
        categories: [],
        cachedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        ...overrides,
    };
}
function createExecutionState(overrides = {}) {
    return {
        executionId: 'exec-123',
        status: 'in_progress',
        completedOperations: [],
        pendingOperations: [],
        lastSuccessfulIndex: 0,
        ...overrides,
    };
}
function isValidIsoDate(str) {
    const date = new Date(str);
    return !isNaN(date.getTime()) && date.toISOString() === str;
}
function isValidVideoId(str) {
    return /^[a-zA-Z0-9_-]{11}$/.test(str);
}
function isValidOpenAiApiKey(str) {
    return str.startsWith('sk-') && str.length >= 48;
}
function isValidContentHash(str) {
    return /^[a-f0-9]{64}$/i.test(str);
}
function createTokenPair(overrides = {}) {
    return {
        accessToken: 'ya29.test-access-token-for-testing-purposes',
        refreshToken: '1//test-refresh-token-for-testing',
        expiresAt: Date.now() + 3600000,
        ...overrides,
    };
}
function createExpiredTokenPair(overrides = {}) {
    return {
        accessToken: 'ya29.expired-access-token',
        refreshToken: '1//expired-refresh-token',
        expiresAt: Date.now() - 3600000,
        ...overrides,
    };
}
exports.TEST_ENCRYPTION_SECRET = 'test-secret-key-that-is-at-least-32-characters-long';
//# sourceMappingURL=utils.js.map