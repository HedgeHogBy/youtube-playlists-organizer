"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CACHE_EXPIRATION_MS = void 0;
exports.generateContentHash = generateContentHash;
exports.generateContentHashFromVideos = generateContentHashFromVideos;
exports.createSnapshotVideoEntry = createSnapshotVideoEntry;
exports.createPlaylistSnapshot = createPlaylistSnapshot;
exports.createPlaylistSnapshotFromData = createPlaylistSnapshotFromData;
exports.validateSnapshot = validateSnapshot;
exports.exportSnapshot = exportSnapshot;
exports.importSnapshot = importSnapshot;
exports.safeImportSnapshot = safeImportSnapshot;
exports.getSnapshotVideoCount = getSnapshotVideoCount;
exports.getSnapshotVideoIds = getSnapshotVideoIds;
exports.verifySnapshotContentHash = verifySnapshotContentHash;
exports.compareSnapshots = compareSnapshots;
const crypto_1 = require("crypto");
const youtube_api_1 = require("../youtube/youtube.api");
exports.CACHE_EXPIRATION_MS = 30 * 24 * 60 * 60 * 1000;
function generateContentHash(videoIds) {
    const sortedIds = [...videoIds].sort();
    const content = sortedIds.join(',');
    return (0, crypto_1.createHash)('sha256').update(content).digest('hex');
}
function generateContentHashFromVideos(videos) {
    const videoIds = videos.map((v) => v.id).filter((id) => id && id.length > 0);
    return generateContentHash(videoIds);
}
function createSnapshotVideoEntry(video, position) {
    const { metadata } = (0, youtube_api_1.extractVideoMetadata)(video, { logMissingFields: false });
    return {
        videoId: video.id,
        playlistItemId: video.playlistItemId,
        title: video.title,
        position,
        metadata,
    };
}
function createPlaylistSnapshot(playlist, videos, categories) {
    const snapshotVideos = videos.map((video, index) => createSnapshotVideoEntry(video, index));
    const contentHash = generateContentHashFromVideos(videos);
    return {
        playlistId: playlist.id,
        playlistTitle: playlist.title,
        createdAt: new Date().toISOString(),
        videos: snapshotVideos,
        contentHash,
        categories,
    };
}
function createPlaylistSnapshotFromData(playlistId, playlistTitle, videos, categories) {
    const snapshotVideos = videos.map((video, index) => createSnapshotVideoEntry(video, index));
    const contentHash = generateContentHashFromVideos(videos);
    return {
        playlistId,
        playlistTitle,
        createdAt: new Date().toISOString(),
        videos: snapshotVideos,
        contentHash,
        categories,
    };
}
function validateSnapshot(snapshot) {
    const errors = [];
    if (!snapshot || typeof snapshot !== 'object') {
        return { valid: false, errors: ['Snapshot must be an object'] };
    }
    const s = snapshot;
    if (typeof s.playlistId !== 'string' || s.playlistId.length === 0) {
        errors.push('playlistId must be a non-empty string');
    }
    if (typeof s.playlistTitle !== 'string') {
        errors.push('playlistTitle must be a string');
    }
    if (typeof s.createdAt !== 'string') {
        errors.push('createdAt must be a string');
    }
    else {
        const date = new Date(s.createdAt);
        if (isNaN(date.getTime())) {
            errors.push('createdAt must be a valid ISO date string');
        }
    }
    if (typeof s.contentHash !== 'string' || s.contentHash.length !== 64) {
        errors.push('contentHash must be a 64-character hex string');
    }
    else if (!/^[0-9a-f]{64}$/i.test(s.contentHash)) {
        errors.push('contentHash must contain only hexadecimal characters');
    }
    if (!Array.isArray(s.videos)) {
        errors.push('videos must be an array');
    }
    else {
        s.videos.forEach((video, index) => {
            const videoErrors = validateSnapshotVideoEntry(video, index);
            errors.push(...videoErrors);
        });
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
function validateSnapshotVideoEntry(video, index) {
    const errors = [];
    const prefix = `videos[${index}]`;
    if (!video || typeof video !== 'object') {
        return [`${prefix} must be an object`];
    }
    const v = video;
    if (typeof v.videoId !== 'string' || v.videoId.length === 0) {
        errors.push(`${prefix}.videoId must be a non-empty string`);
    }
    if (typeof v.playlistItemId !== 'string' || v.playlistItemId.length === 0) {
        errors.push(`${prefix}.playlistItemId must be a non-empty string`);
    }
    if (typeof v.title !== 'string') {
        errors.push(`${prefix}.title must be a string`);
    }
    if (typeof v.position !== 'number' ||
        v.position < 0 ||
        !Number.isInteger(v.position)) {
        errors.push(`${prefix}.position must be a non-negative integer`);
    }
    if (!v.metadata || typeof v.metadata !== 'object') {
        errors.push(`${prefix}.metadata must be an object`);
    }
    else {
        const metadataErrors = validateVideoMetadata(v.metadata, `${prefix}.metadata`);
        errors.push(...metadataErrors);
    }
    return errors;
}
function validateVideoMetadata(metadata, prefix) {
    const errors = [];
    if (!metadata || typeof metadata !== 'object') {
        return [`${prefix} must be an object`];
    }
    const m = metadata;
    if (typeof m.videoId !== 'string') {
        errors.push(`${prefix}.videoId must be a string`);
    }
    if (typeof m.title !== 'string') {
        errors.push(`${prefix}.title must be a string`);
    }
    if (typeof m.description !== 'string') {
        errors.push(`${prefix}.description must be a string`);
    }
    if (!Array.isArray(m.tags)) {
        errors.push(`${prefix}.tags must be an array`);
    }
    if (typeof m.channelName !== 'string') {
        errors.push(`${prefix}.channelName must be a string`);
    }
    if (typeof m.channelCategory !== 'string') {
        errors.push(`${prefix}.channelCategory must be a string`);
    }
    if (m.captions !== undefined && typeof m.captions !== 'string') {
        errors.push(`${prefix}.captions must be a string if present`);
    }
    if (m.chapterTitles !== undefined && !Array.isArray(m.chapterTitles)) {
        errors.push(`${prefix}.chapterTitles must be an array if present`);
    }
    return errors;
}
function exportSnapshot(snapshot) {
    return JSON.stringify(snapshot, null, 2);
}
function importSnapshot(jsonData) {
    let parsed;
    try {
        parsed = JSON.parse(jsonData);
    }
    catch {
        throw new Error('Invalid JSON format');
    }
    const validation = validateSnapshot(parsed);
    if (!validation.valid) {
        throw new Error(`Invalid snapshot: ${validation.errors.join('; ')}`);
    }
    return parsed;
}
function safeImportSnapshot(jsonData) {
    let parsed;
    try {
        parsed = JSON.parse(jsonData);
    }
    catch (e) {
        return {
            snapshot: null,
            validation: {
                valid: false,
                errors: [
                    `Invalid JSON format: ${e instanceof Error ? e.message : 'Unknown error'}`,
                ],
            },
        };
    }
    const validation = validateSnapshot(parsed);
    return {
        snapshot: validation.valid ? parsed : null,
        validation,
    };
}
function getSnapshotVideoCount(snapshot) {
    return snapshot.videos.length;
}
function getSnapshotVideoIds(snapshot) {
    return snapshot.videos.map((v) => v.videoId);
}
function verifySnapshotContentHash(snapshot) {
    const videoIds = getSnapshotVideoIds(snapshot);
    const expectedHash = generateContentHash(videoIds);
    return snapshot.contentHash === expectedHash;
}
function compareSnapshots(oldSnapshot, newSnapshot) {
    const oldIds = new Set(getSnapshotVideoIds(oldSnapshot));
    const newIds = new Set(getSnapshotVideoIds(newSnapshot));
    const added = Array.from(newIds).filter((id) => !oldIds.has(id));
    const removed = Array.from(oldIds).filter((id) => !newIds.has(id));
    const commonIds = Array.from(oldIds).filter((id) => newIds.has(id));
    const oldPositions = new Map(oldSnapshot.videos
        .filter((v) => commonIds.includes(v.videoId))
        .map((v) => [v.videoId, v.position]));
    const newPositions = new Map(newSnapshot.videos
        .filter((v) => commonIds.includes(v.videoId))
        .map((v) => [v.videoId, v.position]));
    let reordered = false;
    for (const id of commonIds) {
        if (oldPositions.get(id) !== newPositions.get(id)) {
            reordered = true;
            break;
        }
    }
    const unchanged = added.length === 0 && removed.length === 0 && !reordered;
    return { added, removed, reordered, unchanged };
}
//# sourceMappingURL=backup.api.js.map