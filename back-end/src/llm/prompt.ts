// Video Categorization Prompt Construction
// Requirements: 5.1, 5.2, 5.3

import type { VideoMetadata } from '../types';
import { MAX_CATEGORIES_PER_BATCH } from './types';

/**
 * System prompt for video categorization
 */
export const CATEGORIZATION_SYSTEM_PROMPT = `You are an expert video content analyzer. Your task is to categorize YouTube videos into meaningful topic-based categories.

Rules:
1. Analyze video titles, descriptions, tags, channel information, and any available captions/chapters
2. Create clear, descriptive category names that represent the main topic or theme
3. Group similar videos together under the same category
4. Each video should be assigned to exactly one category
5. Generate a maximum of ${MAX_CATEGORIES_PER_BATCH} categories
6. Provide a confidence score (0-1) for each category based on how well the videos fit
7. Use concise but descriptive category names (e.g., "Programming Tutorials", "Music Production", "Cooking Recipes")

Output Format:
Return a valid JSON object with the following structure:
{
  "categories": [
    {
      "name": "Category Name",
      "videoIds": ["videoId1", "videoId2"],
      "confidence": 0.95
    }
  ]
}

Important:
- Every video ID from the input must appear in exactly one category
- Do not create empty categories
- Do not include any text outside the JSON object`;

/**
 * Formats a single video's metadata for the prompt
 */
export function formatVideoForPrompt(video: VideoMetadata): string {
  const parts: string[] = [
    `Video ID: ${video.videoId}`,
    `Title: ${video.title}`,
  ];

  if (video.description && video.description.trim()) {
    // Truncate long descriptions to save tokens
    const desc =
      video.description.length > 500
        ? video.description.substring(0, 500) + '...'
        : video.description;
    parts.push(`Description: ${desc}`);
  }

  if (video.tags && video.tags.length > 0) {
    parts.push(`Tags: ${video.tags.join(', ')}`);
  }

  if (video.channelName) {
    parts.push(`Channel: ${video.channelName}`);
  }

  if (video.channelCategory) {
    parts.push(`Channel Category: ${video.channelCategory}`);
  }

  if (video.chapterTitles && video.chapterTitles.length > 0) {
    parts.push(`Chapters: ${video.chapterTitles.join(', ')}`);
  }

  if (video.captions && video.captions.trim()) {
    // Truncate captions to save tokens
    const captions =
      video.captions.length > 1000
        ? video.captions.substring(0, 1000) + '...'
        : video.captions;
    parts.push(`Captions: ${captions}`);
  }

  return parts.join('\n');
}

/**
 * Builds the user prompt with all video metadata
 * Requirements: 5.1 - Analyze video titles, descriptions, tags, and available captions
 * Requirements: 5.2 - Incorporate chapter titles to understand content structure
 */
export function buildCategorizationPrompt(videos: VideoMetadata[]): string {
  if (videos.length === 0) {
    return 'No videos to categorize.';
  }

  const videoSections = videos.map((video, index) => {
    return `--- Video ${index + 1} ---\n${formatVideoForPrompt(video)}`;
  });

  return `Please categorize the following ${videos.length} videos into topic-based categories.

${videoSections.join('\n\n')}

Remember:
- Maximum ${MAX_CATEGORIES_PER_BATCH} categories
- Every video must be assigned to exactly one category
- Return only valid JSON`;
}

/**
 * Builds messages array for chat-based LLM APIs
 */
export function buildCategorizationMessages(videos: VideoMetadata[]): Array<{
  role: 'system' | 'user';
  content: string;
}> {
  return [
    { role: 'system', content: CATEGORIZATION_SYSTEM_PROMPT },
    { role: 'user', content: buildCategorizationPrompt(videos) },
  ];
}
