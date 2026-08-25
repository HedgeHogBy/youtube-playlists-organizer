"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mockYoutubeApiRequest = mockYoutubeApiRequest;
const data_1 = require("./data");
async function mockYoutubeApiRequest(endpoint, options = {}) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (endpoint.startsWith('/playlists')) {
        if (options.method === 'POST') {
            const body = options.body;
            const newPlaylist = {
                id: `mock-pl-${Date.now()}`,
                title: body.snippet.title,
                description: body.snippet.description || '',
                thumbnailUrl: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=320&h=180&fit=crop',
                videoCount: 0,
                updatedAt: new Date().toISOString(),
                isWatchLater: false,
            };
            return {
                data: {
                    id: newPlaylist.id,
                    snippet: {
                        title: newPlaylist.title,
                        description: newPlaylist.description,
                        channelTitle: 'Mock User Channel',
                        publishedAt: newPlaylist.updatedAt,
                        thumbnails: {
                            default: { url: newPlaylist.thumbnailUrl },
                        },
                    },
                    contentDetails: { itemCount: newPlaylist.videoCount },
                },
                status: 201,
                headers: new Headers(),
            };
        }
        const idsToFetch = options.params?.id
            ? options.params.id.split(',')
            : null;
        const requestedPlaylists = idsToFetch
            ? data_1.mockPlaylists.filter((pl) => idsToFetch.includes(pl.id))
            : data_1.mockPlaylists;
        return {
            data: {
                items: requestedPlaylists.map((pl) => ({
                    id: pl.id,
                    snippet: {
                        title: pl.title,
                        description: pl.description,
                        channelTitle: 'Mock User Channel',
                        publishedAt: pl.updatedAt,
                        thumbnails: {
                            default: { url: pl.thumbnailUrl },
                        },
                    },
                    contentDetails: { itemCount: pl.videoCount },
                })),
            },
            status: 200,
            headers: new Headers(),
        };
    }
    if (endpoint.startsWith('/playlistItems')) {
        const playlistId = options.params?.playlistId;
        const videos = data_1.mockVideosMap[playlistId] || [];
        return {
            data: {
                items: videos.map((vid) => ({
                    id: vid.id,
                    snippet: {
                        title: vid.title,
                        description: vid.description,
                        channelTitle: vid.channelName,
                        publishedAt: vid.publishedAt,
                        thumbnails: {
                            default: { url: vid.thumbnailUrl },
                            high: { url: vid.thumbnailUrl },
                        },
                        resourceId: { videoId: vid.id },
                    },
                })),
            },
            status: 200,
            headers: new Headers(),
        };
    }
    if (endpoint.startsWith('/videos')) {
        const idParam = options.params?.id;
        const ids = idParam ? idParam.split(',') : [];
        const allVideos = Object.values(data_1.mockVideosMap).flat();
        const matched = ids
            .map((id) => allVideos.find((v) => v.id === id))
            .filter(Boolean);
        return {
            data: {
                items: matched.map((vid) => ({
                    id: vid.id,
                    snippet: {
                        title: vid.title,
                        description: vid.description,
                        channelTitle: vid.channelName,
                        publishedAt: vid.publishedAt,
                        tags: vid.tags,
                        thumbnails: { default: { url: vid.thumbnailUrl } },
                    },
                    contentDetails: {
                        duration: vid.duration,
                    },
                })),
            },
            status: 200,
            headers: new Headers(),
        };
    }
    throw new Error(`Mock not implemented for endpoint: ${endpoint}`);
}
//# sourceMappingURL=youtube.mock.js.map