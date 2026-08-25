import type { VideoMetadata } from '../types';
export declare const CATEGORIZATION_SYSTEM_PROMPT = "You are an expert video content analyzer. Your task is to categorize YouTube videos into meaningful topic-based categories.\n\nRules:\n1. Analyze video titles, descriptions, tags, channel information, and any available captions/chapters\n2. Create clear, descriptive category names that represent the main topic or theme\n3. Group similar videos together under the same category\n4. Each video should be assigned to exactly one category\n5. Generate a maximum of 10 categories\n6. Provide a confidence score (0-1) for each category based on how well the videos fit\n7. Use concise but descriptive category names (e.g., \"Programming Tutorials\", \"Music Production\", \"Cooking Recipes\")\n\nOutput Format:\nReturn a valid JSON object with the following structure:\n{\n  \"categories\": [\n    {\n      \"name\": \"Category Name\",\n      \"videoIds\": [\"videoId1\", \"videoId2\"],\n      \"confidence\": 0.95\n    }\n  ]\n}\n\nImportant:\n- Every video ID from the input must appear in exactly one category\n- Do not create empty categories\n- Do not include any text outside the JSON object";
export declare function formatVideoForPrompt(video: VideoMetadata): string;
export declare function buildCategorizationPrompt(videos: VideoMetadata[]): string;
export declare function buildCategorizationMessages(videos: VideoMetadata[]): Array<{
    role: 'system' | 'user';
    content: string;
}>;
