import type { YouTubeApiResponse, YouTubeRequestOptions } from '../youtube/youtube.api';
export declare function mockYoutubeApiRequest<T>(endpoint: string, options?: YouTubeRequestOptions): Promise<YouTubeApiResponse<T>>;
