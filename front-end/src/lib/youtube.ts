import type { Video, VideoMetadata } from './types';

export function extractVideoMetadataSimple(
  videos: Video[],
  _options?: { logMissingFields?: boolean },
): VideoMetadata[] {
  return videos.map((video) => ({
    videoId: video.id || '',
    title: video.title || '',
    description: video.description || '',
    tags: video.tags || [],
    channelName: video.channelName || '',
    channelCategory: video.channelCategory || '',
  }));
}

export function extractVideoMetadata(video: Video, _options?: unknown) {
  return {
    metadata: extractVideoMetadataSimple([video])[0],
    missingFields: [],
    restrictedFields: [],
  };
}
