import type {
  YouTubeApiResponse,
  YouTubeRequestOptions,
} from '../youtube/youtube.api';
import { mockPlaylists, mockVideosMap } from './data';
import type { Playlist, Video } from '../types';

export async function mockYoutubeApiRequest<T>(
  endpoint: string,
  options: YouTubeRequestOptions = {},
): Promise<YouTubeApiResponse<T>> {
  // Create a realistic delay
  await new Promise((resolve) => setTimeout(resolve, 300));

  // /playlists - Fetch playlists
  if (endpoint.startsWith('/playlists')) {
    if (options.method === 'POST') {
      const body = options.body as {
        snippet: { title: string; description?: string };
      };
      const newPlaylist: Playlist = {
        id: `mock-pl-${Date.now()}`,
        title: body.snippet.title,
        description: body.snippet.description || '',
        thumbnailUrl:
          'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=320&h=180&fit=crop',
        videoCount: 0,
        updatedAt: new Date().toISOString(),
        isWatchLater: false,
      };
      // For YouTube API POST response shape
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
        } as T,
        status: 201,
        headers: new Headers(),
      };
    }

    // GET playlists
    const idsToFetch = options.params?.id
      ? (options.params.id as string).split(',')
      : null;
    const requestedPlaylists = idsToFetch
      ? mockPlaylists.filter((pl) => idsToFetch.includes(pl.id))
      : mockPlaylists;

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
      } as T,
      status: 200,
      headers: new Headers(),
    };
  }

  // /playlistItems - Fetch videos in a playlist
  if (endpoint.startsWith('/playlistItems')) {
    const playlistId = options.params?.playlistId as string;
    const videos = mockVideosMap[playlistId] || [];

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
      } as T,
      status: 200,
      headers: new Headers(),
    };
  }

  // /videos - Fetch video details (duration, views)
  if (endpoint.startsWith('/videos')) {
    const idParam = options.params?.id as string;
    const ids = idParam ? idParam.split(',') : [];

    // Find videos across all mock lists
    const allVideos = Object.values(mockVideosMap).flat();
    const matched = ids
      .map((id) => allVideos.find((v) => v.id === id))
      .filter(Boolean) as Video[];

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
      } as T,
      status: 200,
      headers: new Headers(),
    };
  }

  throw new Error(`Mock not implemented for endpoint: ${endpoint}`);
}
