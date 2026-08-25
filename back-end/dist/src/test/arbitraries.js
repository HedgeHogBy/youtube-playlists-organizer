"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.youtubePlaylistItemArbitrary = exports.youtubeThumbnailsArbitrary = exports.encryptedDataArbitrary = exports.plaintextArbitrary = exports.encryptionSecretArbitrary = exports.tokenPairArbitrary = exports.refreshTokenArbitrary = exports.accessTokenArbitrary = exports.freshAnalysisCacheArbitrary = exports.expiredAnalysisCacheArbitrary = exports.limitedCategoriesArbitrary = exports.playlistsWithWatchLaterArbitrary = exports.watchLaterPlaylistArbitrary = exports.partialVideoMetadataArbitrary = exports.executionStateArbitrary = exports.pendingOperationArbitrary = exports.completedOperationArbitrary = exports.analysisCacheArbitrary = exports.playlistSnapshotArbitrary = exports.executionResultArbitrary = exports.tokenEstimateArbitrary = exports.categorySuggestionArbitrary = exports.videoMetadataArbitrary = exports.videoArbitrary = exports.playlistArbitrary = exports.userArbitrary = exports.chapterArbitrary = exports.invalidApiKeyArbitrary = exports.anyValidApiKeyArbitrary = exports.anthropicApiKeyArbitrary = exports.googleApiKeyArbitrary = exports.openAiProjectApiKeyArbitrary = exports.openAiApiKeyArbitrary = exports.contentHashArbitrary = exports.tagsArbitrary = exports.tagArbitrary = exports.descriptionArbitrary = exports.titleArbitrary = exports.thumbnailUrlArbitrary = exports.durationArbitrary = exports.isoDateArbitrary = exports.channelIdArbitrary = exports.playlistIdArbitrary = exports.videoIdArbitrary = void 0;
const fc = __importStar(require("fast-check"));
exports.videoIdArbitrary = fc.stringMatching(/^[a-zA-Z0-9_-]{11}$/);
exports.playlistIdArbitrary = fc
    .array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split('')), { minLength: 10, maxLength: 50 })
    .map((chars) => chars.join(''));
exports.channelIdArbitrary = fc
    .array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split('')), { minLength: 20, maxLength: 30 })
    .map((chars) => chars.join(''));
exports.isoDateArbitrary = fc
    .date({
    min: new Date('2005-01-01T00:00:00.000Z'),
    max: new Date('2030-12-31T23:59:59.999Z'),
})
    .filter((d) => !isNaN(d.getTime()))
    .map((d) => d.toISOString());
exports.durationArbitrary = fc
    .tuple(fc.nat({ max: 23 }), fc.nat({ max: 59 }), fc.nat({ max: 59 }))
    .map(([h, m, s]) => {
    if (h > 0)
        return `PT${h}H${m}M${s}S`;
    if (m > 0)
        return `PT${m}M${s}S`;
    return `PT${s}S`;
});
exports.thumbnailUrlArbitrary = fc.webUrl({
    withFragments: false,
    withQueryParameters: false,
});
exports.titleArbitrary = fc
    .string({ minLength: 1, maxLength: 100 })
    .filter((s) => s.trim().length > 0);
exports.descriptionArbitrary = fc.string({ maxLength: 5000 });
exports.tagArbitrary = fc
    .string({ minLength: 1, maxLength: 50 })
    .filter((s) => s.trim().length > 0);
exports.tagsArbitrary = fc.array(exports.tagArbitrary, { maxLength: 20 });
exports.contentHashArbitrary = fc
    .array(fc.constantFrom(...'0123456789abcdef'.split('')), {
    minLength: 64,
    maxLength: 64,
})
    .map((chars) => chars.join(''));
exports.openAiApiKeyArbitrary = fc
    .tuple(fc.constant('sk-'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 45, maxLength: 50 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.openAiProjectApiKeyArbitrary = fc
    .tuple(fc.constant('sk-proj-'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('')), { minLength: 40, maxLength: 50 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.googleApiKeyArbitrary = fc
    .tuple(fc.constant('AIza'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'.split('')), { minLength: 35, maxLength: 35 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.anthropicApiKeyArbitrary = fc
    .tuple(fc.constant('sk-ant-'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-'.split('')), { minLength: 32, maxLength: 50 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.anyValidApiKeyArbitrary = fc.oneof(exports.openAiApiKeyArbitrary, exports.openAiProjectApiKeyArbitrary, exports.googleApiKeyArbitrary, exports.anthropicApiKeyArbitrary);
exports.invalidApiKeyArbitrary = fc.oneof(fc.constant(''), fc.string({ minLength: 1, maxLength: 10 }), fc
    .string({ minLength: 1, maxLength: 50 })
    .filter((s) => !s.startsWith('sk-') && !s.startsWith('AIza')));
exports.chapterArbitrary = fc.record({
    title: exports.titleArbitrary,
    startTime: fc.nat({ max: 36000 }),
});
exports.userArbitrary = fc.record({
    id: fc.uuid(),
    channelId: exports.channelIdArbitrary,
    channelName: exports.titleArbitrary,
    profilePicture: exports.thumbnailUrlArbitrary,
});
exports.playlistArbitrary = fc.record({
    id: exports.playlistIdArbitrary,
    title: exports.titleArbitrary,
    description: exports.descriptionArbitrary,
    thumbnailUrl: exports.thumbnailUrlArbitrary,
    videoCount: fc.nat({ max: 5000 }),
    updatedAt: exports.isoDateArbitrary,
    isWatchLater: fc.boolean(),
});
exports.videoArbitrary = fc.record({
    id: exports.videoIdArbitrary,
    playlistItemId: exports.playlistIdArbitrary,
    title: exports.titleArbitrary,
    description: exports.descriptionArbitrary,
    tags: exports.tagsArbitrary,
    categoryId: fc
        .array(fc.constantFrom(...'0123456789'.split('')), {
        minLength: 1,
        maxLength: 3,
    })
        .map((chars) => chars.join('')),
    thumbnailUrl: exports.thumbnailUrlArbitrary,
    duration: exports.durationArbitrary,
    channelName: exports.titleArbitrary,
    channelCategory: fc.string({ maxLength: 50 }),
    captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
    chapters: fc.option(fc.array(exports.chapterArbitrary, { maxLength: 20 }), {
        nil: undefined,
    }),
    publishedAt: exports.isoDateArbitrary,
});
exports.videoMetadataArbitrary = fc.record({
    videoId: exports.videoIdArbitrary,
    title: exports.titleArbitrary,
    description: exports.descriptionArbitrary,
    tags: exports.tagsArbitrary,
    channelName: exports.titleArbitrary,
    channelCategory: fc.string({ maxLength: 50 }),
    captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
    chapterTitles: fc.option(fc.array(exports.titleArbitrary, { maxLength: 20 }), {
        nil: undefined,
    }),
});
exports.categorySuggestionArbitrary = fc.record({
    id: fc.uuid(),
    name: exports.titleArbitrary,
    videoIds: fc.uniqueArray(exports.videoIdArbitrary, { minLength: 1, maxLength: 50 }),
    matchingPlaylistId: fc.option(exports.playlistIdArbitrary, { nil: undefined }),
    confidence: fc.float({ min: 0, max: 1, noNaN: true }),
});
exports.tokenEstimateArbitrary = fc.record({
    totalTokens: fc.nat({ max: 1000000 }),
    estimatedCostUsd: fc.float({ min: 0, max: 100, noNaN: true }),
    videosCount: fc.nat({ max: 5000 }),
    avgTokensPerVideo: fc.nat({ max: 10000 }),
});
exports.executionResultArbitrary = fc.record({
    createdPlaylists: fc.uniqueArray(fc
        .record({
        categoryName: exports.titleArbitrary,
        playlistId: exports.playlistIdArbitrary,
    })
        .chain(({ categoryName, playlistId }) => fc.record({
        categoryName: fc.constant(categoryName),
        playlistId: fc.constant(playlistId),
        playlistUrl: fc.constant(`https://www.youtube.com/playlist?list=${playlistId}`),
        videosAdded: fc.nat({ max: 500 }),
    })), {
        maxLength: 10,
        comparator: (a, b) => a.categoryName === b.categoryName || a.playlistId === b.playlistId,
    }),
    failedOperations: fc.array(fc.record({
        operation: fc.constantFrom('create_playlist', 'add_video', 'remove_video'),
        error: fc
            .string({ minLength: 1, maxLength: 200 })
            .filter((s) => s.trim().length > 0),
        retryable: fc.boolean(),
    }), { maxLength: 20 }),
    removedFromSource: fc.nat({ max: 5000 }),
});
exports.playlistSnapshotArbitrary = fc.record({
    playlistId: exports.playlistIdArbitrary,
    playlistTitle: exports.titleArbitrary,
    createdAt: exports.isoDateArbitrary,
    videos: fc.array(fc.record({
        videoId: exports.videoIdArbitrary,
        playlistItemId: exports.playlistIdArbitrary,
        title: exports.titleArbitrary,
        position: fc.nat({ max: 5000 }),
        metadata: exports.videoMetadataArbitrary,
    }), { maxLength: 100 }),
    contentHash: exports.contentHashArbitrary,
});
exports.analysisCacheArbitrary = fc.record({
    playlistId: exports.playlistIdArbitrary,
    contentHash: exports.contentHashArbitrary,
    categories: fc.array(exports.categorySuggestionArbitrary, { maxLength: 10 }),
    cachedAt: exports.isoDateArbitrary,
    expiresAt: exports.isoDateArbitrary,
});
exports.completedOperationArbitrary = fc.record({
    type: fc.constantFrom('create_playlist', 'add_video', 'remove_video'),
    playlistId: exports.playlistIdArbitrary,
    videoId: fc.option(exports.videoIdArbitrary, { nil: undefined }),
    timestamp: exports.isoDateArbitrary,
});
exports.pendingOperationArbitrary = fc.record({
    type: fc.constantFrom('create_playlist', 'add_video', 'remove_video'),
    categoryId: fc.option(fc.uuid(), { nil: undefined }),
    playlistId: fc.option(exports.playlistIdArbitrary, { nil: undefined }),
    videoId: fc.option(exports.videoIdArbitrary, { nil: undefined }),
});
exports.executionStateArbitrary = fc.record({
    executionId: fc.uuid(),
    status: fc.constantFrom('in_progress', 'paused', 'completed', 'failed'),
    completedOperations: fc.array(exports.completedOperationArbitrary, {
        maxLength: 100,
    }),
    pendingOperations: fc.array(exports.pendingOperationArbitrary, { maxLength: 100 }),
    lastSuccessfulIndex: fc.nat({ max: 100 }),
});
exports.partialVideoMetadataArbitrary = fc.record({
    videoId: fc.option(exports.videoIdArbitrary, { nil: undefined }),
    title: fc.option(exports.titleArbitrary, { nil: undefined }),
    description: fc.option(exports.descriptionArbitrary, { nil: undefined }),
    tags: fc.option(exports.tagsArbitrary, { nil: undefined }),
    channelName: fc.option(exports.titleArbitrary, { nil: undefined }),
    channelCategory: fc.option(fc.string({ maxLength: 50 }), { nil: undefined }),
    captions: fc.option(fc.string({ maxLength: 10000 }), { nil: undefined }),
    chapterTitles: fc.option(fc.array(exports.titleArbitrary, { maxLength: 20 }), {
        nil: undefined,
    }),
});
exports.watchLaterPlaylistArbitrary = exports.playlistArbitrary.map((p) => ({
    ...p,
    isWatchLater: true,
    title: 'Watch Later',
}));
exports.playlistsWithWatchLaterArbitrary = fc
    .tuple(exports.watchLaterPlaylistArbitrary, fc.array(exports.playlistArbitrary.map((p) => ({ ...p, isWatchLater: false })), { minLength: 0, maxLength: 20 }))
    .map(([watchLater, others]) => {
    const all = [watchLater, ...others];
    return all.sort(() => Math.random() - 0.5);
});
exports.limitedCategoriesArbitrary = fc.array(exports.categorySuggestionArbitrary, { minLength: 0, maxLength: 10 });
exports.expiredAnalysisCacheArbitrary = fc.record({
    playlistId: exports.playlistIdArbitrary,
    contentHash: exports.contentHashArbitrary,
    categories: fc.array(exports.categorySuggestionArbitrary, { maxLength: 10 }),
    cachedAt: fc
        .date({
        min: new Date('2020-01-01'),
        max: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
    })
        .filter((d) => !isNaN(d.getTime()))
        .map((d) => d.toISOString()),
    expiresAt: fc
        .date({
        min: new Date('2020-01-01'),
        max: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    })
        .filter((d) => !isNaN(d.getTime()))
        .map((d) => d.toISOString()),
});
exports.freshAnalysisCacheArbitrary = fc.record({
    playlistId: exports.playlistIdArbitrary,
    contentHash: exports.contentHashArbitrary,
    categories: fc.array(exports.categorySuggestionArbitrary, { maxLength: 10 }),
    cachedAt: fc
        .date({
        min: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000),
        max: new Date(),
    })
        .filter((d) => !isNaN(d.getTime()))
        .map((d) => d.toISOString()),
    expiresAt: fc
        .date({
        min: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
        max: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    })
        .filter((d) => !isNaN(d.getTime()))
        .map((d) => d.toISOString()),
});
exports.accessTokenArbitrary = fc
    .tuple(fc.constant('ya29.'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.split('')), { minLength: 100, maxLength: 200 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.refreshTokenArbitrary = fc
    .tuple(fc.constant('1//'), fc.array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.split('')), { minLength: 50, maxLength: 100 }))
    .map(([prefix, rest]) => prefix + rest.join(''));
exports.tokenPairArbitrary = fc.record({
    accessToken: exports.accessTokenArbitrary,
    refreshToken: exports.refreshTokenArbitrary,
    expiresAt: fc
        .date({
        min: new Date(),
        max: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    })
        .map((d) => d.getTime()),
});
exports.encryptionSecretArbitrary = fc
    .array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-='.split('')), { minLength: 32, maxLength: 64 })
    .map((chars) => chars.join(''));
exports.plaintextArbitrary = fc.string({ minLength: 1, maxLength: 1000 });
exports.encryptedDataArbitrary = fc.record({
    encrypted: fc
        .array(fc.constantFrom(...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('')), { minLength: 60, maxLength: 200 })
        .map((chars) => chars.join('')),
    version: fc.constant(1),
});
exports.youtubeThumbnailsArbitrary = fc.record({
    default: fc.option(fc.record({
        url: exports.thumbnailUrlArbitrary,
        width: fc.integer({ min: 120 }),
        height: fc.integer({ min: 90 }),
    }), { nil: undefined }),
    medium: fc.option(fc.record({
        url: exports.thumbnailUrlArbitrary,
        width: fc.integer({ min: 320 }),
        height: fc.integer({ min: 180 }),
    }), { nil: undefined }),
    high: fc.option(fc.record({
        url: exports.thumbnailUrlArbitrary,
        width: fc.integer({ min: 480 }),
        height: fc.integer({ min: 360 }),
    }), { nil: undefined }),
    standard: fc.option(fc.record({
        url: exports.thumbnailUrlArbitrary,
        width: fc.integer({ min: 640 }),
        height: fc.integer({ min: 480 }),
    }), { nil: undefined }),
    maxres: fc.option(fc.record({
        url: exports.thumbnailUrlArbitrary,
        width: fc.integer({ min: 1280 }),
        height: fc.integer({ min: 720 }),
    }), { nil: undefined }),
});
exports.youtubePlaylistItemArbitrary = fc.record({
    kind: fc.constant('youtube#playlist'),
    etag: fc.string(),
    id: fc.oneof(exports.playlistIdArbitrary, fc.constant('WL')),
    snippet: fc.option(fc.record({
        publishedAt: fc.option(exports.isoDateArbitrary, { nil: undefined }),
        title: fc.option(exports.titleArbitrary, { nil: undefined }),
        description: fc.option(fc.string(), { nil: undefined }),
        thumbnails: fc.option(exports.youtubeThumbnailsArbitrary, { nil: undefined }),
    }), { nil: undefined }),
    contentDetails: fc.option(fc.record({
        itemCount: fc.option(fc.integer({ min: 0 }), { nil: undefined }),
    }), { nil: undefined }),
});
//# sourceMappingURL=arbitraries.js.map