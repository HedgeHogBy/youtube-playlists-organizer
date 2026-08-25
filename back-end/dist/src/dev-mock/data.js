"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mockVideosMap = exports.mockPlaylists = void 0;
const marsVideos = Array.from({ length: 7 }).map((_, i) => ({
    id: `mars-vid-${i}`,
    title: `Terraforming Mars How to Play - Part ${i + 1}`,
    description: `Learn how to play Terraforming Mars, step-by-step tutorial part ${i + 1}.`,
    channelName: 'Board Game Tutorials',
    channelCategory: 'Gaming',
    thumbnailUrl: 'https://images.unsplash.com/photo-1611843467160-25afb8db00f2?w=320&h=180&fit=crop',
    publishedAt: new Date(Date.now() - i * 86400000).toISOString(),
    duration: 'PT15M30S',
    tags: ['board games', 'terraforming mars', 'how to play', 'tutorial'],
    playlistItemId: `pi-mars-${i}`,
    categoryId: '20',
}));
const strategyVideos = Array.from({ length: 40 }).map((_, i) => ({
    id: `strat-vid-${i}`,
    title: `Top Strategy Board Games ${2020 + (i % 5)} - Review #${i + 1}`,
    description: `In-depth review of advanced strategy board games for your game night.`,
    channelName: 'Strategy Gamer',
    channelCategory: 'Gaming',
    thumbnailUrl: 'https://images.unsplash.com/photo-1632765854612-9b02b6ec2b15?w=320&h=180&fit=crop',
    publishedAt: new Date(Date.now() - i * 86400000 * 2).toISOString(),
    duration: `PT${10 + (i % 20)}M`,
    tags: ['strategy', 'board games', 'review', 'tabletop'],
    playlistItemId: `pi-strat-${i}`,
    categoryId: '20',
}));
const clusters = [
    {
        topic: 'Tech Reviews',
        tags: ['tech', 'reviews', 'gadgets', 'smartphones'],
    },
    {
        topic: 'Cooking Masterclass',
        tags: ['cooking', 'food', 'recipe', 'kitchen'],
    },
    { topic: 'Indie Music Mix', tags: ['music', 'indie', 'mix', 'playlist'] },
    { topic: 'Travel Vlogs', tags: ['travel', 'vlog', 'adventure', 'explore'] },
    {
        topic: 'Fitness Workouts',
        tags: ['fitness', 'workout', 'health', 'exercise'],
    },
    { topic: 'Documentaries', tags: ['documentary', 'history', 'science'] },
    {
        topic: 'Coding Tutorials',
        tags: ['coding', 'programming', 'javascript', 'web dev'],
    },
    { topic: 'DIY Projects', tags: ['diy', 'crafts', 'howto', 'maker'] },
    { topic: 'Movie Trailers', tags: ['movie', 'trailer', 'cinema', 'upcoming'] },
    { topic: 'Comedy Sketches', tags: ['comedy', 'sketch', 'funny', 'humor'] },
];
const watchLaterVideos = Array.from({ length: 100 }).map((_, i) => {
    const cluster = clusters[i % clusters.length];
    return {
        id: `wl-vid-${i}`,
        title: `${cluster.topic} - Video ${Math.floor(i / clusters.length) + 1}`,
        description: `A great video about ${cluster.topic.toLowerCase()}.`,
        channelName: `${cluster.topic.split(' ')[0]} Channel`,
        channelCategory: cluster.topic,
        thumbnailUrl: `https://images.unsplash.com/photo-${1500000000000 + i}?w=320&h=180&fit=crop`,
        publishedAt: new Date(Date.now() - i * 86400000 * 5).toISOString(),
        duration: `PT${5 + (i % 50)}M`,
        tags: cluster.tags,
        playlistItemId: `pi-wl-${i}`,
        categoryId: '20',
    };
});
exports.mockPlaylists = [
    {
        id: 'pl-mars',
        title: 'Terraforming Mars How to Play',
        description: 'A complete guide to Terraforming Mars.',
        thumbnailUrl: marsVideos[0].thumbnailUrl,
        videoCount: marsVideos.length,
        updatedAt: new Date(Date.now() - 30 * 86400000).toISOString(),
        isWatchLater: false,
    },
    {
        id: 'pl-strategy',
        title: 'Strategy Board Games',
        description: 'The best strategy board games.',
        thumbnailUrl: strategyVideos[0].thumbnailUrl,
        videoCount: strategyVideos.length,
        updatedAt: new Date(Date.now() - 60 * 86400000).toISOString(),
        isWatchLater: false,
    },
    {
        id: 'WL',
        title: 'Watch Later',
        description: '',
        thumbnailUrl: watchLaterVideos[0].thumbnailUrl,
        videoCount: watchLaterVideos.length,
        updatedAt: new Date(Date.now() - 365 * 86400000).toISOString(),
        isWatchLater: true,
    },
];
exports.mockVideosMap = {
    'pl-mars': marsVideos,
    'pl-strategy': strategyVideos,
    WL: watchLaterVideos,
};
//# sourceMappingURL=data.js.map